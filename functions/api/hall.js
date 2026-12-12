import {generalGuide} from '../../app/hall-guides.js';
import {configured,ready} from '../../server/hall.js';
import {readHallStats,usHallComparisons} from '../../server/stats-hall.js';
import {games} from '../../app/lottery.js';
import {renderCard} from '../../server/hall-card.js';

const orders = {
  latest:'round DESC, revealed_at DESC, id',
  tier:'tier, round DESC, revealed_at DESC, id',
  round:'round DESC, tier, revealed_at DESC, id'
};
const empty = {generated:0,unique:0,matches:0,t1:0,t2:0,t3:0,t4:0,t5:0};
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

async function published(db,rows,language,game) {
  if (!rows.length) return new Map();
  try {
    const {results}=await db.prepare(`SELECT entry_id,public_id,card FROM hall_anonymous_publications JOIN hall_public_cards USING(entry_id)
      WHERE game=? AND state IN ('pending','published') AND entry_id IN (${rows.map(()=>'?').join(',')})`)
      .bind(game,...rows.map(row=>row.id)).all();
    const cards=new Map();
    for (const row of results) {
      try {
        const summary=renderCard(JSON.parse(row.card),language);
        if (summary) cards.set(row.entry_id,{reference:row.public_id,summary});
      } catch { /* Never substitute private text for damaged card data. */ }
    }
    return cards;
  } catch (error) {
    if (/no such table: hall_(anonymous_publications|public_cards)/.test(String(error))) return new Map();
    throw error;
  }
}

async function hasPublishedStory(db,game) {
  const match=game==='lotto645'
    ? 'SELECT entry_id AS id FROM hall_matches'
    : usHallComparisons('i.game=?');
  try {
    const query=db.prepare(`SELECT 1 AS found FROM hall_anonymous_publications p JOIN hall_public_cards c USING(entry_id) JOIN (${match}) m ON m.id=p.entry_id
      WHERE p.game=? AND p.state IN ('pending','published') AND c.card<>'null' ${game==='lotto645'?'':'AND m.tier>0'} LIMIT 1`);
    return Boolean(await (game==='lotto645'?query.bind(game):query.bind(game,game)).first());
  } catch (error) {
    if (/no such table: hall_(anonymous_publications|public_cards)/.test(String(error))) return false;
    throw error;
  }
}

const korea = `SELECT e.id,e.round,e.numbers,e.revealed_at,NULL AS special,
  d.numbers AS winning,d.bonus,d.date,m.tier,m.matched,m.bonus_matched
  FROM hall_matches m JOIN hall_entries e ON e.id=m.entry_id
  JOIN hall_draws d ON d.game=e.game AND d.round=e.round AND d.cutoff=e.cutoff
  WHERE e.game=?`;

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
    const rows=await db.prepare(`SELECT * FROM (${isKorea?korea:usHallComparisons('i.game=?')})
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
    const publicationEnabled=env.HALL_ANONYMOUS_PUBLICATION!=='false';
    const language=query.get('lang')==='ko'?'ko':'en';
    const summaries=publicationEnabled ? await published(db,results,language,game) : new Map();
    const hasPublishedStories=publicationEnabled && (summaries.size>0 || await hasPublishedStory(db,game));
    return json({game,active:Boolean(await ready(env)),stats,hasPublishedStories,hasMore:rows.results.length>20,
      latest:latest ? {...latest,numbers:JSON.parse(latest.numbers)} : null,
      records:results.map((row,index)=>({
        round:row.round,tier:row.tier,date:row.date,special:row.special,bonus:row.bonus,bonus_matched:row.bonus_matched,
        numbers:JSON.parse(row.numbers),winning:JSON.parse(row.winning),matched:JSON.parse(row.matched),
        summary:null,...summaries.get(row.id),
        generalGuide:summaries.has(row.id)?null:generalGuide(game,row.round,language,page*20+index)
      }))});
  } catch (error) {
    if (!isKorea && String(error).includes('no such table: service_hall_')) {
      return json({game,active:false,stats:empty,records:[],latest:null});
    }
    return json({error:'unavailable'},503);
  }
}
