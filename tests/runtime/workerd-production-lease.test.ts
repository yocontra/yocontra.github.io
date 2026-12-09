import { expect, test as it } from 'bun:test'
import { COLLISION_VERSION } from '../../src/experiments/out-west/content/manifest.ts'
import { PROTOCOL_VERSION } from '../../src/experiments/out-west/runtime/protocol.ts'
import { hangTimeout } from '../timeout.ts'
import { runProductionScenario } from './workerd-production-harness.ts'

const testBudgetMs = hangTimeout(120_000)

interface LeaseResult {
  closed: boolean
  leaseCycle: { held: number; closeAfterDenial: number } | null
}

it(
  'quiet room closes when its global lease is denied and rejects over-budget joins cleanly',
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
      phase('lease SDK join');
      room = await client.consumeSeatReservation(seat.reservation);
      room.reconnection.enabled = false;
      room.onMessage('control', () => {});
      room.onMessage('events', () => {});
      room.onMessage('network-ping', message => setTimeout(() => room.send('network-pong', { nonce: message.nonce }), 100));
      let closed = false;
      room.onLeave(() => { closed = true; });
      phase('lease exhaustion');
      await fetch(base + '/__test/exhaust');
      await waitFor(() => closed, Boolean, 'Quiet room never closed after its lease was denied', 90000);
      const closedAt = Date.now();
      // Judge the close against the room's own lease grants, not the test's sleeps, so host stalls cannot shift it.
      const { history } = await json(base + '/__test/native-leases');
      const refusal = history.find(entry => !entry.ok && !entry.finish && !entry.id.startsWith('test-exhaust-'));
      const granted = refusal && history.filter(entry => entry.id === refusal.id && entry.ok && !entry.finish && entry.at < refusal.at).at(-1);
      const leaseCycle = refusal && granted ? { held: refusal.at - granted.at, closeAfterDenial: closedAt - refusal.at } : null;
      const beforeRefusal = await (await fetch(base + '/town/lobbies')).json();
      const account3 = await (await fetch(base + '/__test/seed')).json();
      const denied = await fetch(base + '/town/join', {
        method: 'POST',
        headers: { ...headers, Authorization: 'Bearer ' + account3.token },
        body: JSON.stringify({ wire: 10, protocol: ${PROTOCOL_VERSION}, collision: ${JSON.stringify(COLLISION_VERSION)}, turnstileToken: 'fixture-provider-proof' }),
      });
      const deniedBody = await denied.json();
      const afterRefusal = await (await fetch(base + '/town/lobbies')).json();
      if (denied.status !== 503 || deniedBody.reason !== 'over_budget' || JSON.stringify(beforeRefusal) !== JSON.stringify(afterRefusal)) {
        throw new Error('Lease denial did not gracefully release directory assignment: ' + JSON.stringify({ status: denied.status, deniedBody, beforeRefusal, afterRefusal }));
      }
      return { closed, leaseCycle };
    `
    const result = await runProductionScenario<LeaseResult>('lease', bodyJs, testBudgetMs)
    expect(result.closed).toBe(true)
    // The quiet room keeps its paid 30 s lease, is refused at its next renewal, and closes on that refusal.
    expect(result.leaseCycle?.held).toBeGreaterThanOrEqual(30_000)
    expect(result.leaseCycle?.held).toBeLessThan(60_000)
    expect(result.leaseCycle?.closeAfterDenial).toBeGreaterThanOrEqual(0)
    expect(result.leaseCycle?.closeAfterDenial).toBeLessThan(15_000)
  },
  testBudgetMs,
)
