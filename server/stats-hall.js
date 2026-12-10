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

const koreaIssuance = `
  SELECT game, round, cutoff, numbers FROM hall_entries
  WHERE game = 'lotto645' AND reward_verified = 1 AND generated_at <= revealed_at AND revealed_at < cutoff`;
const issuance = `${koreaIssuance}
  UNION ALL
  SELECT game, round, cutoff, numbers FROM service_hall_us_issuances
  WHERE revealed_at < cutoff`;

const gameTiers = Object.fromEntries(Object.entries(games).map(([id, game]) => [id, game.rules.at(-1).tiers]));
const tierCases = gameTiers.lotto645.map(([count, extra], index) =>
  `WHEN main_matched=${count}${extra === null ? '' : ` AND special_matched=${Number(extra)}`} THEN ${index + 1}`).join(' ');

// Inputs are SQL expressions supplied by the callers, never request parameters.
export function validNumberArray(column, count, max) {
  return `CASE WHEN json_valid(${column}) THEN json_type(${column})='array'
    AND json_array_length(${column})=${count}
    AND (SELECT COUNT(DISTINCT value) FROM json_each(${column}) WHERE type='integer' AND value BETWEEN 1 AND ${max})=${count}
    ELSE 0 END`;
}

const usRuleVersions=Object.entries(games).filter(([,game])=>game.country==='US')
  .flatMap(([id,game])=>game.rules.toReversed().map(rule=>({
    ...rule,when:`i.game='${id}' AND i.round>=${Number(rule.since.replaceAll('-',''))}`
  })));
const usLimit=field=>`CASE ${usRuleVersions.map(rule=>`WHEN ${rule.when} THEN ${rule[field]}`).join(' ')} ELSE 0 END`;
const usMainMax=usLimit('max');
const usSpecialMax=usLimit('specialMax');
const usTiers=gameTiers.powerball.map(([count,extra],index)=>
  `WHEN json_array_length(matched)=${count} AND bonus_matched=${Number(extra)} THEN ${index+1}`).join(' ');

export function usHallComparisons(where='1', order='') {
  return `SELECT *,CASE ${usTiers} ELSE 0 END AS tier FROM (
    SELECT i.id,i.game,i.round,i.cutoff,i.numbers,i.special,i.revealed_at,d.numbers AS winning,d.bonus,
      substr(i.round,1,4)||'-'||substr(i.round,5,2)||'-'||substr(i.round,7,2) AS date,
      (SELECT json_group_array(value) FROM json_each(i.numbers)
        WHERE value IN (SELECT value FROM json_each(d.numbers))) AS matched,
      i.special=d.bonus AS bonus_matched
    FROM service_hall_us_issuances i JOIN service_hall_verified_draws d
      ON i.game=d.game AND i.round=d.round AND i.cutoff=d.cutoff
    WHERE i.revealed_at<i.cutoff AND d.numbers IS NOT NULL AND (${where})
      AND ${validNumberArray('i.numbers',5,usMainMax)} AND ${validNumberArray('d.numbers',5,usMainMax)}
      AND typeof(i.special)='integer' AND i.special BETWEEN 1 AND ${usSpecialMax}
      AND typeof(d.bonus)='integer' AND d.bonus BETWEEN 1 AND ${usSpecialMax}
    ${order})`;
}

export async function readHallStats(db) {
  const {results} = await db.prepare(`
    WITH issuance AS (${koreaIssuance}),
    joined AS (
      SELECT i.game, i.numbers, COALESCE(v.numbers, h.numbers) AS winning,
             COALESCE(v.bonus, h.bonus) AS bonus
      FROM issuance i
      LEFT JOIN service_hall_verified_draws v
        ON v.game = i.game AND v.round = i.round AND v.cutoff = i.cutoff
      LEFT JOIN hall_draws h
        ON i.game = 'lotto645' AND h.game = i.game AND h.round = i.round AND h.cutoff = i.cutoff
        AND h.observed_at >= h.date || 'T11:35:00.000Z'
      WHERE i.game='lotto645'
    ), comparison AS (
      SELECT game, ${validNumberArray('numbers',6,45)} AND ${validNumberArray('winning',6,45)} AS compared,
        (SELECT COUNT(*) FROM json_each(CASE WHEN json_valid(numbers) THEN numbers ELSE '[]' END)
          WHERE value IN (SELECT value FROM json_each(CASE WHEN json_valid(winning) THEN winning ELSE '[]' END))) AS main_matched,
        bonus IN (SELECT value FROM json_each(CASE WHEN json_valid(numbers) THEN numbers ELSE '[]' END)) AS special_matched
      FROM joined
    ), classified AS (
      SELECT game, compared, CASE WHEN compared = 0 THEN 0 ${tierCases} ELSE 0 END AS tier
      FROM comparison
    ), all_games AS (
      SELECT game,compared,tier FROM classified
      UNION ALL
      SELECT i.game,u.id IS NOT NULL,COALESCE(u.tier,0)
      FROM service_hall_us_issuances i LEFT JOIN (${usHallComparisons()}) u ON i.id=u.id
    )
    SELECT game, compared, tier, COUNT(*) AS total FROM all_games GROUP BY game, compared, tier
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
      ORDER BY v.checked_at NULLS FIRST,t.round LIMIT 1`)
      .bind(game, game === 'lotto645' ? new Date(now.getTime() - 35 * 60_000).toISOString() : checkedAt).first();
    if (candidate) await refreshDraw(db, candidate, checkedAt, fetcher);
  }
}
