import { expect, test as it } from 'bun:test'
import { hangTimeout } from '../timeout.ts'
import { runProductionScenario } from './workerd-production-harness.ts'

const testBudgetMs = hangTimeout(120_000)

interface SettlementResult {
  settlement: {
    concurrentFlushed: number
    earned: number
    ambiguousEarned: number
    failedFlushed: number
    recovered: number
    leftAt: number | null
  }
  orphanCode: number
  recoveredVisit: boolean
  restoredProfile: { xp: number; purse: number }
  ledgerXp: number
}

it(
  'settlement alarms recover failed D1 deposits and orphan sockets are rejected cleanly',
  async () => {
    const bodyJs = `
      phase('settlement recovery');
      const settlement = await (await fetch(base + '/__test/settlement')).json();
      try { await fetch(base + '/__test/restart-settlement'); } catch {}
      const beforeRetry = await db.prepare('SELECT xp,purse FROM profiles WHERE account_id=?').bind(settlement.accountId).first();
      if (beforeRetry.xp !== 75 || beforeRetry.purse !== 250) {
        throw new Error('Expected failed recovery to retain pending deposit');
      }
      await new Promise(resolve => setTimeout(resolve, 6500));
      await db.prepare('DROP TRIGGER reject_pending_deposit').run();
      phase('pending deposit retry');
      const retryStarted = Date.now();
      let restoredProfile;
      do {
        await new Promise(resolve => setTimeout(resolve, 250));
        restoredProfile = await db.prepare('SELECT xp,purse FROM profiles WHERE account_id=?').bind(settlement.accountId).first();
      } while (restoredProfile.purse !== 269 && Date.now() - retryStarted < 60000);
      phase('pending deposit retry complete', restoredProfile);
      phase('orphan socket rejection');
      const orphanResponse = await mf.dispatchFetch('http://localhost/__test/orphan-socket', { headers: { Upgrade: 'websocket' } });
      const orphan = orphanResponse.webSocket;
      if (!orphan) throw new Error('Missing orphan socket');
      orphan.accept();
      const orphanClosed = new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Orphan socket silently ignored input')), 30000);
        orphan.addEventListener('close', event => { clearTimeout(timeout); resolve(event.code); });
      });
      orphan.send(new Uint8Array([13]));
      const orphanCode = await orphanClosed;
      const restoredVisit = await waitFor(
        () => db.prepare('SELECT left_at FROM ffa_sessions WHERE id=?').bind(settlement.visitId).first(),
        visit => visit?.left_at !== null,
        'Recovered visit was never closed',
        30000,
      ).catch(() => null);
      const ledger = await db.prepare('SELECT COALESCE(SUM(xp),0) AS xp FROM ledger WHERE account_id=?').bind(settlement.accountId).first();
      return { settlement, orphanCode, recoveredVisit: restoredVisit !== null, restoredProfile, ledgerXp: ledger.xp };
    `
    const result = await runProductionScenario<SettlementResult>('settlement', bodyJs, testBudgetMs)
    expect(result.settlement).toMatchObject({
      concurrentFlushed: 30,
      earned: 45,
      ambiguousEarned: 55,
      failedFlushed: 55,
      recovered: 75,
      leftAt: null,
      pendingSql: 1,
      immediateAlarm: true,
    })
    expect(result.orphanCode).toBe(1012)
    expect(result.recoveredVisit).toBe(true)
    expect(result.restoredProfile).toEqual({ xp: 79, purse: 269 })
    expect(result.ledgerXp).toBe(result.restoredProfile.xp)
  },
  testBudgetMs,
)
