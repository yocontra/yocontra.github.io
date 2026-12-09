import { expect, test as it } from 'bun:test'
import { join } from 'node:path'
import process from 'node:process'
import { COLLISION_VERSION } from '../../src/experiments/out-west/content/manifest.ts'
import { PROTOCOL_VERSION } from '../../src/experiments/out-west/runtime/protocol.ts'
import { hangTimeout } from '../timeout.ts'
import { runProductionScenario } from './workerd-production-harness.ts'

const testBudgetMs = hangTimeout(120_000)

interface SeatLifecycleResult {
  replayPurse: number
  replacementPreserved: boolean
  coldOk: boolean
}

it(
  'reserved seats expire or abort cleanly and cold metadata survives restarts',
  async () => {
    const root = process.cwd()
    const bodyJs = `
      // Keep the eight real D1 batches inside workerd. The host binding proxy can lose
      // in-flight native references when multiple JavaScript promises resolve concurrently.
      phase('concurrent ledger replay');
      const replayAccount = await json(base + '/__test/seed');
      const replayResponse = await fetch(base + '/__test/concurrent-ledger', {
        method: 'POST',
        body: JSON.stringify({ accountId: replayAccount.accountId }),
      });
      const replay = await replayResponse.json();
      if (!replayResponse.ok || replay.purse !== 950) {
        throw new Error('Concurrent ledger replay did not credit exactly once: ' + JSON.stringify(replay));
      }
      phase('stale budget generation guard');
      const staleBudget = await (await fetch(base + '/__test/stale-native-budget')).json();
      if (!staleBudget.replacementPreserved) {
        throw new Error('Stale budget continuation crossed room generation');
      }
      phase('first authenticated reservation');
      const account = await (await fetch(base + '/__test/seed')).json();
      const headers = { Origin: 'http://127.0.0.1:4390', Authorization: 'Bearer ' + account.token, 'Content-Type': 'application/json' };
      const abandonedResponse = await fetch(base + '/town/join', {
        method: 'POST',
        headers,
        body: JSON.stringify({ wire: 10, protocol: ${PROTOCOL_VERSION}, collision: ${JSON.stringify(COLLISION_VERSION)}, turnstileToken: 'fixture-provider-proof' }),
      });
      const abandoned = await abandonedResponse.json();
      if (abandonedResponse.status !== 201) throw new Error(JSON.stringify(abandoned));
      const timingUrl = base + '/__test/native-timing?lobbyId=' + encodeURIComponent(abandoned.lobbyId);
      const waiting = await (await fetch(timingUrl)).json();
      if (waiting.timers.length || waiting.active || waiting.physics || waiting.core || waiting.tick !== 0 || waiting.timer || waiting.cleanup || waiting.lease || waiting.leaseTimer || waiting.seats !== 1 || !waiting.alarm || waiting.alarm > Date.now() + 30000) {
        throw new Error('Reserved seat retained native resources instead of durable metadata: ' + JSON.stringify(waiting));
      }
      // The seat's own 30 s expiry alarm must clear everything; poll for it instead of guessing when a loaded host fires it.
      await waitFor(
        () => json(timingUrl),
        expired => !(expired.timers.length || expired.active || expired.physics || expired.core || expired.timer || expired.running || expired.cleanup || expired.leaseTimer || expired.lease || expired.seats !== 0 || expired.alarm !== null),
        'Abandoned reservation retained room duration or lease',
        90000,
      );
      phase('close during delayed first lease');
      const closingResponse = await fetch(base + '/town/join', {
        method: 'POST',
        headers,
        body: JSON.stringify({ wire: 10, protocol: ${PROTOCOL_VERSION}, collision: ${JSON.stringify(COLLISION_VERSION)}, turnstileToken: 'fixture-provider-proof' }),
      });
      const closingSeat = await closingResponse.json();
      await fetch(base + '/__test/delay-native-lease');
      const { WebSocket: RawSocket } = await import(${JSON.stringify(join(root, 'node_modules/ws/wrapper.mjs'))});
      const closing = new RawSocket(closingSeat.wsUrl + '&sessionId=' + encodeURIComponent(closingSeat.reservation.sessionId), { headers: { Origin: headers.Origin } });
      await new Promise((resolve, reject) => { closing.once('open', resolve); closing.once('error', reject); });
      const closedEarly = new Promise(resolve => closing.once('close', resolve));
      closing.close();
      await closedEarly;
      await new Promise(resolve => setTimeout(resolve, 650));
      const early = await (await fetch(base + '/__test/native-timing?lobbyId=' + encodeURIComponent(closingSeat.lobbyId))).json();
      const earlyLeases = await (await fetch(base + '/__test/native-leases')).json();
      if (early.active || early.physics || early.core || early.timer || early.lease || early.leaseTimer || early.humans || early.bots || earlyLeases.active) {
        throw new Error('Close during delayed first lease resurrected native work: ' + JSON.stringify({ early, earlyLeases }));
      }
      phase('cold metadata seat restart');
      const response = await fetch(base + '/town/join', {
        method: 'POST',
        headers,
        body: JSON.stringify({ wire: 10, protocol: ${PROTOCOL_VERSION}, collision: ${JSON.stringify(COLLISION_VERSION)}, turnstileToken: 'fixture-provider-proof' }),
      });
      const seat = await response.json();
      if (response.status !== 201) throw new Error(JSON.stringify(seat));
      const warm = await (await fetch(base + '/__test/native-timing?lobbyId=' + encodeURIComponent(seat.lobbyId))).json();
      try { await fetch(base + '/__test/restart-native?lobbyId=' + encodeURIComponent(seat.lobbyId)); } catch {}
      const cold = await (await fetch(base + '/__test/native-timing?lobbyId=' + encodeURIComponent(seat.lobbyId))).json();
      if (cold.instance === warm.instance || cold.active || cold.physics || cold.core || cold.seats !== 1 || cold.lease) {
        throw new Error('Cold metadata seat did not survive without native allocation: ' + JSON.stringify({ warm, cold }));
      }
      return {
        replayPurse: replay.purse,
        replacementPreserved: Boolean(staleBudget.replacementPreserved),
        coldOk: cold.seats === 1 && !cold.active,
      };
    `
    const result = await runProductionScenario<SeatLifecycleResult>(
      'lifecycle',
      bodyJs,
      testBudgetMs,
    )
    expect(result.replayPurse).toBe(950)
    expect(result.replacementPreserved).toBe(true)
    expect(result.coldOk).toBe(true)
  },
  testBudgetMs,
)
