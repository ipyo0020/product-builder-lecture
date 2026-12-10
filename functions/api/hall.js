import {configured,ready} from '../../server/hall.js';
import {readHallStats} from '../../server/stats-hall.js';
import {games} from '../../app/lottery.js';
import {anonymousSummary} from '../../app/hall-anonymous-copy.js';

const orders = {
  latest:'round DESC, revealed_at DESC, id',
  tier:'tier, round DESC, revealed_at DESC, id',
  round:'round DESC, tier, revealed_at DESC, id'
};
const empty = {generated:0,unique:0,matches:0,t1:0,t2:0,t3:0,t4:0,t5:0};
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

async function published(db,rows,language) {
  if (!rows.length) return new Map();
  try {
    const {results}=await db.prepare(`SELECT entry_id,public_id,theme FROM hall_anonymous_publications
      WHERE state='published' AND entry_id IN (${rows.map(()=>'?').join(',')})`)
      .bind(...rows.map(row=>row.id)).all();
    return new Map(results.map(row=>[row.entry_id,{reference:row.public_id,summary:anonymousSummary(row.theme,language)}]));
  } catch (error) {
    if (String(error).includes('no such table: hall_anonymous_publications')) return new Map();
    throw error;
  }
}

async function hasPublishedStory(db,game) {
  const match=game==='lotto645'
    ? 'SELECT entry_id AS id FROM hall_matches'
    : us(game);
  try {
    const query=db.prepare(`SELECT 1 AS found FROM hall_anonymous_publications p JOIN (${match}) m ON m.id=p.entry_id
      WHERE p.game=? AND p.state='published' ${game==='lotto645'?'':'AND m.tier>0'} LIMIT 1`);
    return Boolean(await (game==='lotto645'?query.bind(game):query.bind(game,game)).first());
  } catch (error) {
    if (String(error).includes('no such table: hall_anonymous_publications')) return false;
    throw error;
  }
}

const korea = `SELECT e.id,e.round,e.numbers,e.revealed_at,NULL AS special,
  d.numbers AS winning,d.bonus,d.date,m.tier,m.matched,m.bonus_matched
  FROM hall_matches m JOIN hall_entries e ON e.id=m.entry_id
  JOIN hall_draws d ON d.game=e.game AND d.round=e.round AND d.cutoff=e.cutoff
  WHERE e.game=?`;

function us(game) {
  const tiers=games[game].rules.at(-1).tiers.map(([count,extra],index)=>
    `WHEN json_array_length(matched)=${count} AND bonus_matched=${Number(extra)} THEN ${index+1}`).join(' ');
  return `SELECT *,CASE ${tiers} ELSE 0 END AS tier FROM (
    SELECT i.id,i.round,i.numbers,i.special,i.revealed_at,d.numbers AS winning,d.bonus,
      substr(i.round,1,4)||'-'||substr(i.round,5,2)||'-'||substr(i.round,7,2) AS date,
      (SELECT json_group_array(value) FROM json_each(i.numbers)
        WHERE value IN (SELECT value FROM json_each(d.numbers))) AS matched,
      i.special=d.bonus AS bonus_matched
    FROM service_hall_us_issuances i JOIN service_hall_verified_draws d
      ON i.game=d.game AND i.round=d.round AND i.cutoff=d.cutoff
    WHERE i.game=? AND i.revealed_at<i.cutoff AND d.numbers IS NOT NULL)`;
}

export async function onRequestGet({request,env}) {
  const query = new URL(request.url).searchParams;
  const game = query.get('game') || 'lotto645';
  const tier = query.get('tier') || '';
  const sort = query.get('sort') || 'latest';
  const page = Number(query.get('page') || '0');
  if (!Object.hasOwn(orders,sort) || !Object.hasOwn(games,game) ||
      (tier && !games[game].rules.at(-1).tiers.some((_,index)=>String(index+1)===tier)) ||
      !Number.isSafeInteger(page) || page<0 || page>1000000) return json({error:'invalid'},400);
  if (!configured(env)) return json({game,active:false,stats:empty,records:[],latest:null});
  const db = env.HALL_DB;
  const isKorea=game==='lotto645';
  try {
    const rows=await db.prepare(`SELECT * FROM (${isKorea?korea:us(game)})
      WHERE tier>0 AND (?='' OR tier=CAST(? AS INTEGER)) ORDER BY ${orders[sort]} LIMIT 21 OFFSET ?`)
      .bind(game,tier,tier,page*20).all();
    let latest=null;
    let stats;
    if (isKorea) {
      const [totals,draw]=await db.batch([
        db.prepare(`SELECT COUNT(*) AS generated,COUNT(DISTINCT e.numbers) AS "unique",COUNT(m.tier) AS matches,
          COUNT(CASE WHEN m.tier=1 THEN 1 END) AS t1,COUNT(CASE WHEN m.tier=2 THEN 1 END) AS t2,
          COUNT(CASE WHEN m.tier=3 THEN 1 END) AS t3,COUNT(CASE WHEN m.tier=4 THEN 1 END) AS t4,
          COUNT(CASE WHEN m.tier=5 THEN 1 END) AS t5
          FROM hall_entries e LEFT JOIN hall_matches m ON e.id=m.entry_id WHERE e.game=?`).bind(game),
        db.prepare('SELECT * FROM hall_draws WHERE game=? ORDER BY round DESC LIMIT 1').bind(game)
      ]);
      stats=totals.results[0];
      latest=draw.results[0];
    } else {
      const data=(await readHallStats(db)).byGame[game];
      stats={generated:data.issued,compared:data.compared,matches:data.matches,
        ...Object.fromEntries(Object.entries(data.byTier).map(([key,value])=>['t'+key,value]))};
    }
    const results=rows.results.slice(0,20);
    const publicationEnabled=env.HALL_ANONYMOUS_PUBLICATION==='true';
    const summaries=publicationEnabled ? await published(db,results,query.get('lang')) : new Map();
    const hasPublishedStories=publicationEnabled && (summaries.size>0 || await hasPublishedStory(db,game));
    return json({game,active:Boolean(await ready(env)),stats,hasPublishedStories,hasMore:rows.results.length>20,
      latest:latest ? {...latest,numbers:JSON.parse(latest.numbers)} : null,
      records:results.map(row=>({
        round:row.round,tier:row.tier,date:row.date,special:row.special,bonus:row.bonus,bonus_matched:row.bonus_matched,
        numbers:JSON.parse(row.numbers),winning:JSON.parse(row.winning),matched:JSON.parse(row.matched),
        summary:null,...summaries.get(row.id)
      }))});
  } catch (error) {
    if (!isKorea && String(error).includes('no such table: service_hall_')) {
      return json({game,active:false,stats:empty,records:[],latest:null});
    }
    return json({error:'unavailable'},503);
  }
}
