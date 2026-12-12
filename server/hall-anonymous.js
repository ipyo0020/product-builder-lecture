import {renderCard} from './hall-card.js';

export const hallNoticeVersion='anonymous-hall-v3';

export async function ownerKey(receiptId) {
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(receiptId));
  return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}

export async function hideAnonymousByOwner(db,receiptId) {
  return db.prepare(`UPDATE hall_anonymous_publications SET state='hidden',theme=NULL,claim=NULL,lease_until=NULL
    WHERE owner_key=? AND state<>'hidden'`).bind(await ownerKey(receiptId));
}

// Additive companion to migration 0009. No changes to existing ledgers or match data.
// Removing consent erases the separately stored code in the same transaction.
async function ensureCards(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS hall_public_cards (
      entry_id TEXT PRIMARY KEY REFERENCES hall_anonymous_publications(entry_id) ON DELETE CASCADE,
      card TEXT NOT NULL)`),
    db.prepare(`CREATE TRIGGER IF NOT EXISTS hall_card_withdraw AFTER UPDATE OF state ON hall_anonymous_publications
      WHEN NEW.state IN ('hidden','rejected') BEGIN DELETE FROM hall_public_cards WHERE entry_id=NEW.entry_id; END`)
  ]);
}

export async function enrollAnonymous(db,id,game,receiptId,card) {
  if (!renderCard(card,'ko')) return [];
  try { await ensureCards(db); } catch { return []; }
  const ledger=game==='lotto645'?'hall_entries':'service_hall_us_issuances';
  const ref=crypto.randomUUID();
  return [
    db.prepare(`INSERT INTO hall_anonymous_publications (entry_id,public_id,owner_key,game)
      SELECT id,?,?,? FROM ${ledger} WHERE id=?`).bind(ref,await ownerKey(receiptId),game,id),
    db.prepare(`INSERT INTO hall_public_cards SELECT entry_id,? FROM hall_anonymous_publications
      WHERE public_id=? AND state='pending'`).bind(JSON.stringify({...card,notice:hallNoticeVersion}),ref)
  ];
}
