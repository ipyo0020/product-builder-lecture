import {games, localClock, scheduledDraw, ruleFor, validNumbers} from '../app/lottery.js';
import {providers} from './providers/index.js';
import {lotteryState} from './lottery-sync.js';

const dayMs = 86_400_000;

export function usHallTarget(gameId, now) {
  if (gameId !== 'powerball' && gameId !== 'mega') return null;
  const game = games[gameId];
  const {date, time} = scheduledDraw(game, now);
  const localAsUtc = Date.parse(date + 'T' + time + ':00Z');
  const clock = localClock(game, new Date(localAsUtc));
  const offset = Date.parse(clock.date + 'T' + clock.time + ':00Z') - localAsUtc;
  return {round: Number(date.replaceAll('-', '')), cutoff: new Date(localAsUtc - offset).toISOString()};
}

const issuance = `
  SELECT game, round, cutoff, numbers, special FROM hall_entries
  WHERE game = 'lotto645' AND reward_verified = 1 AND generated_at <= revealed_at AND revealed_at < cutoff
  UNION ALL
  SELECT game, round, cutoff, numbers, special FROM service_hall_us_issuances
  WHERE revealed_at < cutoff`;

const gameTiers = Object.fromEntries(Object.entries(games).map(([id, game]) => [id, game.rules.at(-1).tiers]));
const tierCases = Object.entries(gameTiers).flatMap(([id, tiers]) => tiers.map(([count, extra], index) => {
  const special = extra === null ? '' : ` AND special_matched = ${Number(extra)}`;
  return `WHEN game = '${id}' AND main_matched = ${count}${special} THEN ${index + 1}`;
})).join('\n');

export async function readHallStats(db) {
  const {results} = await db.prepare(`
    WITH issuance AS (${issuance}),
    joined AS (
      SELECT i.game, i.numbers, i.special, COALESCE(v.numbers, h.numbers) AS winning,
             COALESCE(v.bonus, h.bonus) AS bonus
      FROM issuance i
      LEFT JOIN service_hall_verified_draws v
        ON v.game = i.game AND v.round = i.round AND v.cutoff = i.cutoff
      LEFT JOIN hall_draws h
        ON i.game = 'lotto645' AND h.game = i.game AND h.round = i.round AND h.cutoff = i.cutoff
        AND h.observed_at >= h.date || 'T11:35:00.000Z'
    ), comparison AS (
      SELECT game, winning IS NOT NULL AS compared,
        (SELECT COUNT(*) FROM json_each(numbers) WHERE value IN (SELECT value FROM json_each(winning))) AS main_matched,
        CASE WHEN game = 'lotto645' THEN bonus IN (SELECT value FROM json_each(numbers))
             ELSE bonus = special END AS special_matched
      FROM joined
    ), classified AS (
      SELECT game, compared, CASE WHEN compared = 0 THEN 0 ${tierCases} ELSE 0 END AS tier
      FROM comparison
    )
    SELECT game, compared, tier, COUNT(*) AS total FROM classified GROUP BY game, compared, tier
  `).all();
  const result = {
    issued: 0, compared: 0, matches: 0,
    byGame: Object.fromEntries(Object.entries(gameTiers).map(([id, tiers]) => [id, {
      issued: 0, compared: 0, matches: 0,
      byTier: Object.fromEntries(tiers.map((_, index) => [index + 1, 0]))
    }]))
  };
  for (const row of results) {
    const game = result.byGame[row.game];
    game.issued += row.total;
    result.issued += row.total;
    if (row.compared) {
      game.compared += row.total;
      result.compared += row.total;
    }
    if (row.tier) {
      game.byTier[row.tier] += row.total;
      game.matches += row.total;
      result.matches += row.total;
    }
  }
  return result;
}

function drawDate(game, round, cutoff) {
  if (game === 'lotto645') return cutoff.slice(0, 10);
  const ymd = String(round);
  return ymd.slice(0, 4) + '-' + ymd.slice(4, 6) + '-' + ymd.slice(6, 8);
}

async function refreshDraw(db, candidate, checkedAt, fetcher) {
  const {game: id, round, cutoff} = candidate;
  const game = games[id];
  const date = drawDate(id, round, cutoff);
  const before = new Date(Date.parse(date + 'T00:00:00Z') + dayMs).toISOString().slice(0, 10);
  let verified;
  try {
    const saved = await lotteryState(db,id);
    const recent = saved?.draws ? JSON.parse(saved.draws).filter(draw=>draw.date===date) : [];
    const draws = recent.length ? recent : await providers[game.provider].load({game, id, before, fetcher});
    const rules = ruleFor(game, date);
    verified = draws.find(draw => draw.date === date && (id !== 'lotto645' || Number(draw.id) === round) &&
      rules && validNumbers(draw.numbers, rules.count, rules.max) && validNumbers([draw.special], 1, rules.specialMax));
  } catch {
    console.warn('Official statistics draw unavailable', id, round);
  }

  await db.prepare(`INSERT INTO service_hall_verified_draws (game, round, cutoff, numbers, bonus, checked_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(game, round, cutoff) DO UPDATE SET
      numbers = COALESCE(excluded.numbers, service_hall_verified_draws.numbers),
      bonus = COALESCE(excluded.bonus, service_hall_verified_draws.bonus),
      checked_at = excluded.checked_at
    WHERE excluded.checked_at > service_hall_verified_draws.checked_at`)
    .bind(id, round, cutoff, verified ? JSON.stringify(verified.numbers) : null, verified?.special ?? null, checkedAt).run();
}

export async function syncServiceHallDraws(db, now = new Date(), fetcher = fetch) {
  const checkedAt = now.toISOString();
  for (const game of Object.keys(games)) {
    const candidate = await db.prepare(`WITH issuance AS (${issuance}),
      targets AS (SELECT DISTINCT game, round, cutoff FROM issuance WHERE game = ? AND cutoff <= ?)
      SELECT t.game, t.round, t.cutoff FROM targets t
      LEFT JOIN service_hall_verified_draws v ON v.game = t.game AND v.round = t.round AND v.cutoff = t.cutoff
      ORDER BY v.checked_at NULLS FIRST, t.round LIMIT 1`)
      .bind(game, game === 'lotto645' ? new Date(now.getTime() - 35 * 60_000).toISOString() : checkedAt).first();
    if (candidate) await refreshDraw(db, candidate, checkedAt, fetcher);
  }
}
