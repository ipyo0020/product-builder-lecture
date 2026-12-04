import {configured,ready} from '../../server/hall.js';

const orders = {
  latest:'d.round DESC,e.revealed_at DESC,e.id',
  tier:'m.tier,d.round DESC,e.revealed_at DESC,e.id',
  round:'d.round DESC,m.tier,e.revealed_at DESC,e.id'
};
const empty = {generated:0,unique:0,matches:0,t1:0,t2:0,t3:0,t4:0,t5:0};
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export async function onRequestGet({request,env}) {
  const query = new URL(request.url).searchParams;
  const game = query.get('game') || 'lotto645';
  const tier = query.get('tier') || '';
  const sort = query.get('sort') || 'latest';
  const page = Number(query.get('page') || '0');
  if (!Object.hasOwn(orders,sort) || !['','1','2','3','4','5'].includes(tier) ||
      !['lotto645','powerball','mega'].includes(game) ||
      !Number.isSafeInteger(page) || page<0 || page>1000000) return json({error:'invalid'},400);
  if (game!=='lotto645' || !configured(env)) return json({game,active:false,stats:empty,records:[],latest:null});
  const db = env.HALL_DB;
  try {
    const [totals,draw,rows] = await db.batch([
      db.prepare(`SELECT COUNT(*) AS generated,COUNT(DISTINCT e.numbers) AS "unique",COUNT(m.tier) AS matches,
        COUNT(CASE WHEN m.tier=1 THEN 1 END) AS t1,COUNT(CASE WHEN m.tier=2 THEN 1 END) AS t2,
        COUNT(CASE WHEN m.tier=3 THEN 1 END) AS t3,COUNT(CASE WHEN m.tier=4 THEN 1 END) AS t4,
        COUNT(CASE WHEN m.tier=5 THEN 1 END) AS t5
        FROM hall_entries e LEFT JOIN hall_matches m ON e.id=m.entry_id WHERE e.game=?`).bind(game),
      db.prepare('SELECT * FROM hall_draws WHERE game=? ORDER BY round DESC LIMIT 1').bind(game),
      db.prepare(`SELECT e.id,e.round,e.numbers,
        d.numbers AS winning,d.bonus,d.date,m.tier,m.matched,m.bonus_matched,
        s.public_summary,
        CASE WHEN s.publication_scope='full' THEN s.dream END AS dream,
        CASE WHEN s.publication_scope='full' THEN s.report END AS report,
        CASE WHEN s.publication_scope='full' THEN s.reasons END AS reasons
        FROM hall_matches m JOIN hall_entries e ON e.id=m.entry_id
        JOIN hall_draws d ON e.game=d.game AND e.round=d.round
        LEFT JOIN hall_stories s ON s.entry_id=e.id AND s.approved_at IS NOT NULL AND s.public_summary IS NOT NULL
        WHERE e.game=? AND (?='' OR m.tier=CAST(? AS INTEGER))
        ORDER BY ${orders[sort]} LIMIT 21 OFFSET ?`).bind(game,tier,tier,page*20)
    ]);
    const latest = draw.results[0];
    return json({game,active:Boolean(await ready(env)),stats:totals.results[0],hasMore:rows.results.length>20,
      latest:latest ? {...latest,numbers:JSON.parse(latest.numbers)} : null,
      records:rows.results.slice(0,20).map(({public_summary,...row})=>({
        summary:public_summary ? JSON.parse(public_summary) : null,
        ...row,numbers:JSON.parse(row.numbers),winning:JSON.parse(row.winning),matched:JSON.parse(row.matched),
        report:row.report ? JSON.parse(row.report) : null,reasons:row.reasons ? JSON.parse(row.reasons) : null
      }))});
  } catch {
    return json({error:'unavailable'},503);
  }
}
