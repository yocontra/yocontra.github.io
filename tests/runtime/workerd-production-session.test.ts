import { expect, test as it } from 'bun:test'
import { PENDING_MS } from '../../api/src/town/registry.ts'
import { COLLISION_VERSION } from '../../src/experiments/out-west/content/manifest.ts'
import { PROTOCOL_VERSION } from '../../src/experiments/out-west/runtime/protocol.ts'
import { hangTimeout } from '../timeout.ts'
import { runProductionScenario } from './workerd-production-harness.ts'

const testBudgetMs = hangTimeout(120_000)

interface SessionResult {
  status: number
  applied: { seq: number; yaw: number; tick: number }
}

it(
  'production auth joins, batched input, bot fill, pending expiry, and call-out blocks work end to end',
  async () => {
    const bodyJs = `
      const account = await (await fetch(base + '/__test/seed')).json();
      const headers = { Origin: 'http://127.0.0.1:4390', Authorization: 'Bearer ' + account.token, 'Content-Type': 'application/json' };
      const response = await fetch(base + '/town/join', {
        method: 'POST',
        headers,
        body: JSON.stringify({ wire: 10, protocol: ${PROTOCOL_VERSION}, collision: ${JSON.stringify(COLLISION_VERSION)}, turnstileToken: 'fixture-provider-proof' }),
      });
      const seat = await response.json();
      if (response.status !== 201) throw new Error(JSON.stringify(seat));
      const client = new Client(base + '/town/' + seat.lobbyId + '?' + new URL(seat.wsUrl).searchParams.toString(), { headers: { Origin: headers.Origin } });
      phase('first native SDK join');
      room = await client.consumeSeatReservation(seat.reservation);
      room.reconnection.enabled = false;
      room.onMessage('control', () => {});
      room.onMessage('events', () => {});
      room.onMessage('network-ping', message => setTimeout(() => room.send('network-pong', { nonce: message.nonce }), 100));
      const visitRows = () => db.prepare('SELECT id,left_at FROM ffa_sessions WHERE account_id=?').bind(account.accountId).all();
      const visit = await waitFor(visitRows, rows => rows.results.length === 1 && rows.results[0].left_at === null, 'Native authenticated join did not persist an open session');
      const self = () => [...(room.state.players?.values() ?? [])].find(player => player.sessionId === room.sessionId);
      const batches = batchInputs(room.connection), input = room.input({ mode: 'reliable' });
      Object.assign(input.data, { seq: 1, moveX: .5, moveZ: 0, yaw: .25, pitch: 0, buttons: 0, viewTime: 0 });
      input.send();
      Object.assign(input.data, { seq: 2, yaw: .75 });
      input.send();
      const applied = await waitFor(() => ({ seq: self()?.seq, yaw: self()?.yaw, tick: room.state.tick }), value => value.seq === 2 && value.tick > 5, 'Batched input was not applied');
      batches.dispose();
      const linkStats = await waitFor(() => json(base + '/town/' + seat.lobbyId + '/stats'), stats => stats.links.some(link => link.rtt.length > 0), 'Native game judging did not measure trusted socket round trips');
      const measured = linkStats.links.find(link => link.rtt.length > 0);
      if (measured.rtt[0] < 80) throw new Error('Native game judging did not measure trusted socket round trips: ' + JSON.stringify(linkStats.links));
      const lobbyTiming = () => json(base + '/__test/native-timing?lobbyId=' + encodeURIComponent(seat.lobbyId));
      const population = await waitFor(lobbyTiming, value => value.bots === 4, 'Actual production bot population never filled');
      if (population.bots !== 4 || population.humans !== 1 || !population.physics || !population.timer || !population.lease) {
        throw new Error('Actual production bot population/lifecycle violated: ' + JSON.stringify(population));
      }
      const originalVisit = visit.results[0].id;
      await room.leave(false);
      // Well inside the 10 s avatar linger: the loop must stop on the last leave, not when the linger ends.
      await waitFor(lobbyTiming, empty => !(empty.timers.some(timer => timer.kind === 'interval' || timer.delay > 1000) || empty.active || empty.physics || empty.core || empty.timer || empty.running || empty.cleanup || empty.leaseTimer || empty.lease || empty.bots || empty.humans), 'Last online human left resident work', 5000);
      await waitFor(lobbyTiming, flushed => !(flushed.timers.length || flushed.active || flushed.physics || flushed.lease), 'Final SDK flush retained recurring work', 5000);
      phase('fresh authenticated return');
      const rejoinResponse = await fetch(base + '/town/join', {
        method: 'POST',
        headers,
        body: JSON.stringify({ wire: 10, protocol: ${PROTOCOL_VERSION}, collision: ${JSON.stringify(COLLISION_VERSION)}, turnstileToken: 'fixture-provider-proof' }),
      });
      const rejoinSeat = await rejoinResponse.json();
      if (rejoinResponse.status !== 201) throw new Error(JSON.stringify(rejoinSeat));
      phase('fresh native SDK join');
      room = await new Client(base + '/town/' + rejoinSeat.lobbyId + '?' + new URL(rejoinSeat.wsUrl).searchParams.toString(), { headers: { Origin: headers.Origin } }).consumeSeatReservation(rejoinSeat.reservation);
      room.reconnection.enabled = false;
      room.onMessage('control', () => {});
      room.onMessage('events', () => {});
      room.onMessage('network-ping', message => setTimeout(() => room.send('network-pong', { nonce: message.nonce }), 100));
      await waitFor(visitRows, rows => rows.results.length === 2 && rows.results.some(value => value.id === originalVisit && value.left_at !== null) && rows.results.filter(value => value.left_at === null).length === 1, 'Fresh room return did not close and settle the zero-human visit');
      // Negative check: occupants must outlive every pending directory reservation.
      phase('occupied pending reservation expiry', { waitMs: ${PENDING_MS + 1000} });
      await new Promise(resolve => setTimeout(resolve, ${PENDING_MS + 1000}));
      const account2 = await (await fetch(base + '/__test/seed')).json();
      const otherHeaders = { ...headers, Authorization: 'Bearer ' + account2.token };
      const otherResponse = await fetch(base + '/town/join', {
        method: 'POST',
        headers: otherHeaders,
        body: JSON.stringify({ wire: 10, protocol: ${PROTOCOL_VERSION}, collision: ${JSON.stringify(COLLISION_VERSION)}, turnstileToken: 'fixture-provider-proof' }),
      });
      const otherSeat = await otherResponse.json();
      if (otherResponse.status !== 201) throw new Error(JSON.stringify(otherSeat));
      phase('block after the pending native seat was issued');
      const pairUrl = base + '/__test/callout-pair?' + new URLSearchParams({ lobbyId: seat.lobbyId, a: account.accountId, b: account2.accountId });
      const changeBlock = async (method, actor, target) => await fetch(base + '/blocks', { method, headers: { ...headers, Authorization: 'Bearer ' + actor.token }, body: JSON.stringify({ name: target.name }) });
      if (!(await changeBlock('POST', account, account2)).ok) throw new Error('Block with pending seat failed');
      phase('second authenticated SDK join');
      other = await new Client(base + '/town/' + otherSeat.lobbyId + '?' + new URL(otherSeat.wsUrl).searchParams.toString(), { headers: { Origin: headers.Origin } }).consumeSeatReservation(otherSeat.reservation);
      other.reconnection.enabled = false;
      other.onMessage('control', () => {});
      other.onMessage('events', () => {});
      other.onMessage('network-ping', message => other.send('network-pong', { nonce: message.nonce }));
      await waitFor(() => json(base + '/town/lobbies'), directory => directory.lobbies.find(value => value.lobbyId === seat.lobbyId)?.players === 2, 'Directory lost authenticated occupants after reservation expiry', 10000);
      phase('authoritative live call-out blocks and reconnect');
      const pairBefore = await json(pairUrl);
      if (!pairBefore?.blocked || !pairBefore.connected.every(Boolean)) throw new Error('Pending native seat missed D1 block: ' + JSON.stringify(pairBefore));
      const requirePair = async blocked => {
        const pair = await json(pairUrl);
        if (pair?.blocked !== blocked) throw new Error('Wrong live call-out block: ' + JSON.stringify(pair));
        return pair;
      };
      const changePair = async (method, actor, target, blocked) => {
        const res = await changeBlock(method, actor, target);
        if (!res.ok) throw new Error('Block update failed ' + res.status + ': ' + await res.text());
        return await requirePair(blocked);
      };
      await changePair('DELETE', account, account2, false);
      await changePair('POST', account2, account, true);
      await changePair('POST', account, account2, true);
      await changePair('DELETE', account2, account, true);
      await other.leave(false);
      await waitFor(() => json(pairUrl), pair => pair?.connected[1] === false, 'Second rider lingered without its peer', 5000);
      await changePair('DELETE', account, account2, false);
      const otherAgainResponse = await fetch(base + '/town/join', {
        method: 'POST',
        headers: otherHeaders,
        body: JSON.stringify({ wire: 10, protocol: ${PROTOCOL_VERSION}, collision: ${JSON.stringify(COLLISION_VERSION)}, turnstileToken: 'fixture-provider-proof' }),
      });
      const otherAgain = await otherAgainResponse.json();
      if (otherAgainResponse.status !== 201) throw new Error(JSON.stringify(otherAgain));
      other = await new Client(base + '/town/' + otherAgain.lobbyId + '?' + new URL(otherAgain.wsUrl).searchParams.toString(), { headers: { Origin: headers.Origin } }).consumeSeatReservation(otherAgain.reservation);
      other.reconnection.enabled = false;
      other.onMessage('control', () => {});
      other.onMessage('events', () => {});
      other.onMessage('network-ping', message => other.send('network-pong', { nonce: message.nonce }));
      const pairAfter = await requirePair(false);
      if (JSON.stringify(pairAfter.players) !== JSON.stringify(pairBefore.players) || !pairAfter.connected.every(Boolean)) {
        throw new Error('Call-out reconnect did not reclaim the original rider: ' + JSON.stringify(pairAfter));
      }
      return { status: response.status, applied };
    `
    const result = await runProductionScenario<SessionResult>('session', bodyJs, testBudgetMs)
    expect(result.status).toBe(201)
    expect(result.applied.seq).toBe(2)
    expect((result.applied.yaw + Math.PI * 2) % (Math.PI * 2)).toBeCloseTo(0.75, 4)
    expect(result.applied.tick).toBeGreaterThan(5)
  },
  testBudgetMs,
)
