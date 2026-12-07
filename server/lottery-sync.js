import {games, localClock, scheduledDraw} from '../app/lottery.js';
import {providers} from './providers/index.js';

const minute = 60_000;
const window = 120 * minute;
const korea = {...games.lotto645, time:'20:45'};

export function lotteryTarget(id, now) {
  const game = id === 'lotto645' ? korea : games[id];
  const {date, time} = scheduledDraw(game, now, true);
  const localAsUtc = Date.parse(date+'T'+time+':00Z');
  const clock = localClock(game, new Date(localAsUtc));
  const offset = Date.parse(clock.date+'T'+clock.time+':00Z') - localAsUtc;
  return {date, startsAt:localAsUtc-offset};
}

export async function lotteryState(db, id) {
  if (!db) return null;
  try {
    return await db.prepare('SELECT * FROM lottery_sync WHERE game=?').bind(id).first();
  } catch (error) {
    // Pages can run while the migration is being rolled out.
    if (String(error).includes('no such table: lottery_sync')) return null;
    throw error;
  }
}

export async function refreshLottery(db, id, {now=new Date(), fetcher=fetch, force=false}={}) {
  const game = games[id];
  const target = lotteryTarget(id, now);
  const previous = await lotteryState(db,id);
  const checking = now.toISOString();
  const interval = now-target.startsAt <= window ? 5*minute : 30*minute;
  if (!force && (previous?.latest_date >= target.date ||
      (previous?.target_date === target.date && now-Date.parse(previous.checked_at) < interval))) return null;

  let draws = [];
  let error = null;
  try {
    const rows = await providers[game.provider].load({game,id,fetcher});
    draws = rows.filter(draw=>draw.date <= target.date).sort((a,b)=>b.date.localeCompare(a.date));
    if (draws[0]?.date !== target.date) error = 'result_pending';
  } catch (cause) {
    error = 'provider_unavailable';
    console.warn('Lottery provider request failed',id,target.date,String(cause).slice(0,200));
  }
  const latest = draws[0]?.date ?? null;
  const statements = [db.prepare(`INSERT INTO lottery_sync (game,target_date,checked_at,error)
    VALUES (?,?,?,?)
    ON CONFLICT(game) DO UPDATE SET
      target_date=excluded.target_date, checked_at=excluded.checked_at, error=excluded.error
    WHERE excluded.checked_at >= lottery_sync.checked_at`).bind(id,target.date,checking,error)];
  if (latest) {
    statements.push(db.prepare(`UPDATE lottery_sync SET latest_date=?, updated_at=?, draws=?
      WHERE game=? AND (latest_date IS NULL OR latest_date < ? OR
        (latest_date=? AND ? IS NULL AND updated_at <= ?))`)
      .bind(latest,checking,JSON.stringify(draws.slice(0,21)),id,latest,latest,error,checking));
  }
  await db.batch(statements);
  if (error && now-target.startsAt >= window) console.warn('Lottery update overdue',id,target.date,error);
  return {draws,error};
}
