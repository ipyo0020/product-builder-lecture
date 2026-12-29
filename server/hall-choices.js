import {ownerKey} from './hall-anonymous.js';
import {renderSummary} from './hall-card.js';

const day=86400000;
export const choicesEnabled=env=>env.HALL_STORY_APPROVAL==='text-v1' && env.HALL_ANONYMOUS_PUBLICATION!=='false';

export async function stageChoice(db,id,game,receipt,card) {
  const ledger=game==='lotto645'?'hall_entries':'service_hall_us_issuances';
  const now=Date.now();
  const ko=renderSummary(card,'ko'),en=renderSummary(card,'en');
  if (!ko || !en) throw Error('Invalid summary');
  return db.prepare(`INSERT INTO hall_story_choices
    (entry_id,public_id,owner_key,game,notice,evidence,summary_ko,summary_en,created,expires)
    SELECT id,?,?,game,'text-v1',?,?,?,?,?
    FROM ${ledger} WHERE id=? AND game=?`)
    .bind(crypto.randomUUID(),await ownerKey(receipt.id),JSON.stringify(card),
      JSON.stringify(ko),JSON.stringify(en),now,now+14*day,id,game);
}

// Read back the exact committed candidate for this signed reading. Never use
// the in-memory proposal as proof of persistence or return private evidence.
export async function readStoredSummary(db,receiptId,game,language) {
  if (!['ko','en'].includes(language)) return null;
  const row=await db.prepare(`SELECT evidence,summary_ko,summary_en FROM hall_story_choices
    WHERE owner_key=? AND game=? AND notice='text-v1' AND expires>?`)
    .bind(await ownerKey(receiptId),game,Date.now()).first();
  if (!row) return null;
  try {
    const code=JSON.parse(row.evidence);
    const ko=renderSummary(code,'ko'),en=renderSummary(code,'en');
    if (!ko || !en || row.summary_ko!==JSON.stringify(ko) || row.summary_en!==JSON.stringify(en)) return null;
    return language==='ko'?ko:en;
  } catch { return null; }
}

const matched=`((c.game='lotto645' AND EXISTS(SELECT 1 FROM hall_matches m WHERE m.entry_id=c.entry_id AND m.tier>0))
  OR EXISTS(SELECT 1 FROM hall_retention_us_outcomes o JOIN service_hall_us_issuances i ON i.id=o.entry_id
    JOIN hall_retention_us_draws d ON d.game=i.game AND d.round=i.round AND d.cutoff=i.cutoff
    WHERE i.game=c.game AND o.entry_id=c.entry_id AND o.tier>0 AND o.draw_confirmed_at=d.confirmed_at))`;

export async function reconcileChoices(env,now=Date.now()) {
  const db=env.HALL_DB;
  if (!await db.prepare("SELECT 1 FROM sqlite_master WHERE name='hall_story_choices'").first()) return;
  const statements=[db.prepare('DELETE FROM hall_story_choices WHERE expires<=?').bind(now)];
  if (choicesEnabled(env)) {
    statements.push(db.prepare(`UPDATE hall_story_choices AS c SET published=?,expires=created+?
      WHERE published IS NULL AND expires>? AND notice='text-v1' AND ${matched}`)
      .bind(now,365*day,now));
  }
  await db.batch(statements);
}

export async function addStories(db,rows,game,language,cards) {
  if (!rows.length) return;
  const now=Date.now();
  const column=language==='ko'?'summary_ko':'summary_en';
  // A verified official match is the publication condition, not the time the
  // scheduled Worker last reconciled it. Pending candidates were already
  // privacy-validated and saved with the current notice at issuance.
  // Keep the same match, expiration and exact-projection checks below.
  const {results}=await db.prepare(`SELECT entry_id,public_id,evidence,${column} AS summary
    FROM hall_story_choices c WHERE game=? AND notice='text-v1'
    AND expires>? AND entry_id IN (${rows.map(()=>'?').join(',')}) AND ${matched}`)
    .bind(game,now,...rows.map(r=>r.id)).all();
  for (const row of results) {
    try {
      // Only the exact bilingual projection of validated codes can cross the public boundary.
      const summary=renderSummary(JSON.parse(row.evidence),language);
      if (summary && row.summary===JSON.stringify(summary)) {
        cards.set(row.entry_id,{reference:row.public_id,summary});
      }
    } catch { /* Damaged summaries stay private. */ }
  }
}
