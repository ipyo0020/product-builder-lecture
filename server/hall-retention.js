import {usHallComparisons} from './stats-hall.js';

const week = 7*86_400_000;
const batchSize = 50;
const cutoff = now => new Date(now.getTime()-week).toISOString();

export function privatePayload(db, {id,receipt,game,dream,initial,lucky}) {
  const ledger = game==='lotto645' ? 'hall_entries' : 'service_hall_us_issuances';
  return db.prepare(`INSERT INTO hall_private_payloads (id,receipt_id,game,dream,report,reasons)
    SELECT id,?,?,?, ?,? FROM ${ledger} WHERE id=?`)
    .bind(receipt.id,game,dream,JSON.stringify(initial),JSON.stringify(lucky.explanations),id);
}

export async function compareUsIssuances(db,now=new Date()) {
  const pending=usHallComparisons(`EXISTS (
    SELECT 1 FROM hall_retention_us_draws r
    WHERE r.game=i.game AND r.round=i.round AND r.cutoff=i.cutoff
      AND NOT EXISTS (SELECT 1 FROM hall_retention_us_outcomes o
        WHERE o.entry_id=i.id AND o.draw_confirmed_at=r.confirmed_at)
  )`, 'ORDER BY i.round,i.id LIMIT 250');
  return db.prepare(`INSERT INTO hall_retention_us_outcomes (entry_id,draw_confirmed_at,compared_at,tier)
    SELECT p.id,r.confirmed_at,MAX(?,r.confirmed_at),p.tier FROM (${pending}) p
    JOIN hall_retention_us_draws r ON r.game=p.game AND r.round=p.round AND r.cutoff=p.cutoff
    WHERE 1
    ON CONFLICT(entry_id) DO UPDATE SET
      draw_confirmed_at=excluded.draw_confirmed_at,compared_at=excluded.compared_at,tier=excluded.tier
    WHERE excluded.draw_confirmed_at>hall_retention_us_outcomes.draw_confirmed_at`)
    .bind(now.toISOString()).run();
}

export async function cleanupHall(db,now=new Date()) {
  for (const [kind,table,key] of [
    ['private','hall_private_payloads','id'],
    ['unmatched_story','hall_stories','entry_id']
  ]) {
    const eligible = `SELECT id FROM hall_retention_ready WHERE kind=? AND confirmed_at<=?
      ORDER BY confirmed_at,id LIMIT ${batchSize}`;
    await db.batch([
      db.prepare(`INSERT INTO hall_retention_log (ran_at,kind,deleted)
        SELECT ?,?,COUNT(*) FROM (${eligible}) HAVING COUNT(*)>0`)
        .bind(now.toISOString(),kind,kind,cutoff(now)),
      db.prepare(`DELETE FROM ${table} WHERE ${key} IN (${eligible})`).bind(kind,cutoff(now))
    ]);
  }
}

export async function hallRetentionStatus(db,now=new Date()) {
  const [size,queue,log,readings,issues,stories,sync]=await db.batch([
    db.prepare('SELECT 1'),
    db.prepare(`SELECT kind,COUNT(*) AS scheduled,COUNT(CASE WHEN confirmed_at<=? THEN 1 END) AS due,
      MIN(confirmed_at) AS earliest FROM hall_retention_ready GROUP BY kind`).bind(cutoff(now)),
    db.prepare('SELECT ran_at,kind,deleted FROM hall_retention_log ORDER BY id DESC LIMIT 20'),
    db.prepare('SELECT completed FROM service_reading_totals WHERE id=1'),
    db.prepare(`SELECT game,COUNT(*) AS issued,COUNT(DISTINCT numbers || '/' || COALESCE(special,0)) AS combinations FROM (
      SELECT game,numbers,special FROM hall_entries
      UNION ALL SELECT game,numbers,special FROM service_hall_us_issuances) GROUP BY game`),
    db.prepare(`SELECT (SELECT COUNT(*) FROM hall_private_payloads) AS private,
      (SELECT COUNT(*) FROM hall_stories WHERE report<>'') AS consentReports`),
    db.prepare('SELECT game,synced_at FROM hall_sync')
  ]);
  return {sizeBytes:size.meta?.size_after??null,queue:queue.results.map(({earliest,...row})=>({
    ...row,nextDeletionAt:new Date(Date.parse(earliest)+week).toISOString()
  })),log:log.results,completedReadings:readings.results[0]?.completed??null,issues:issues.results,
  stories:stories.results[0],sync:sync.results};
}
