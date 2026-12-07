import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {hallEnvironment} from './hall-fixture.js';
import {recordOtherGame} from '../server/hall.js';
import {readHallStats, syncServiceHallDraws, usHallTarget} from '../server/stats-hall.js';

function setup() {
  const fixture = hallEnvironment();
  fixture.sqlite.exec(readFileSync(new URL('../migrations/0006_service_hall.sql', import.meta.url), 'utf8'));
  return fixture;
}

test('US draw deadlines follow New York standard and daylight time', () => {
  assert.deepEqual(usHallTarget('powerball', new Date('2026-01-05T22:00:00Z')), {
    round: 20260105, cutoff: '2026-01-06T03:59:00.000Z'
  });
  assert.deepEqual(usHallTarget('powerball', new Date('2026-07-06T22:00:00Z')), {
    round: 20260706, cutoff: '2026-07-07T02:59:00.000Z'
  });
  assert.deepEqual(usHallTarget('mega', new Date('2026-07-08T03:00:00Z')), {
    round: 20260710, cutoff: '2026-07-11T03:00:00.000Z'
  });
});

test('US reveals increment anonymous issuance exactly once after a verified reward', async () => {
  const {sqlite, env} = setup();
  const now = new Date();
  const receipt = {id: 'verified-receipt', expires: Math.floor(now.getTime() / 1000) + 600};
  const lucky = {main_numbers: [1, 2, 3, 4, 5], special_numbers: [6]};
  assert.equal(await recordOtherGame(env, receipt, 'powerball', lucky, now), false);
  sqlite.prepare('INSERT INTO hall_rewards VALUES (?, ?, ?)').run(receipt.id, 'verified-event', now.toISOString());
  const reveals = await Promise.all([
    recordOtherGame(env, receipt, 'powerball', lucky, now),
    recordOtherGame(env, receipt, 'powerball', lucky, now)
  ]);
  assert.deepEqual(reveals, [true, false]);
  assert.deepEqual((await readHallStats(env.HALL_DB)).byGame.powerball, {
    issued: 1, compared: 0, matches: 0, byTier: {1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0}
  });
  assert.doesNotMatch(JSON.stringify(sqlite.prepare('SELECT * FROM service_hall_us_issuances').all()), /verified-receipt|verified-event/);
});

test('Hall counts eligible official comparisons, winner tiers, corrections, and unmatched units', async () => {
  const {sqlite, env} = setup();
  const lottoCutoff = '2026-07-04T11:00:00.000Z';
  sqlite.prepare('INSERT INTO hall_rewards VALUES (?, ?, ?)').run('kor', 'event-kor', '2026-07-04T10:00:00.000Z');
  sqlite.prepare(`INSERT INTO hall_entries
    (id,session_id,game,round,cutoff,numbers,generated_at,revealed_at,interpretation_at,
     algorithm_version,literature_version,reward_verified)
    VALUES ('internal','kor','lotto645',1231,?,'[1,2,3,4,5,8]',?,?,?,'production','none',1)`)
    .run(lottoCutoff, '2026-07-04T10:00:00.000Z', '2026-07-04T10:01:00.000Z', '2026-07-04T09:00:00.000Z');
  sqlite.prepare(`INSERT INTO hall_draws VALUES ('lotto645',1231,'2026-07-04',?,'[1,2,3,4,5,6]',8,'2026-07-04T11:39:00.000Z')`).run(lottoCutoff);
  const issue = sqlite.prepare('INSERT INTO service_hall_us_issuances VALUES (?, ?, ?, ?, ?, ?, ?)');
  issue.run('p1', 'powerball', 20260706, '2026-07-07T02:59:00.000Z', '[10,11,12,13,14]', 9, '2026-07-06T01:00:00.000Z');
  issue.run('p2', 'powerball', 20260706, '2026-07-07T02:59:00.000Z', '[10,11,12,13,14]', 8, '2026-07-06T01:00:00.000Z');
  issue.run('m1', 'mega', 20260707, '2026-07-08T03:00:00.000Z', '[1,2,3,4,5]', 6, '2026-07-06T01:00:00.000Z');
  assert.throws(() => issue.run('late', 'mega', 20260707, '2026-07-08T03:00:00.000Z', '[1,2,3,4,5]', 6, '2026-07-08T03:00:00.000Z'));

  const pending = await readHallStats(env.HALL_DB);
  assert.equal(pending.issued, 4);
  assert.equal(pending.compared, 1);
  assert.equal(pending.byGame.lotto645.byTier[2], 1);

  let corrected = false;
  const fixtureFetch = async url => {
    if (url.hostname === 'data.ny.gov') {
      return Response.json(url.pathname.includes('d6yy-54nr')
        ? [{draw_date: '2026-07-06T00:00:00', winning_numbers: corrected ? '10 11 12 13 14 08' : '01 02 03 04 05 09'}]
        : [{draw_date: '2026-07-07T00:00:00', winning_numbers: '01 02 03 04 05', mega_ball: '06'}]);
    }
    const winning = corrected ? [9, 10, 11, 12, 13, 14] : [1, 2, 3, 4, 5, 6];
    return Response.json({data: {list: [{ltEpsd: 1231, ltRflYmd: '20260704', bnsWnNo: 8,
      ...Object.fromEntries(winning.map((value, index) => ['tm' + (index + 1) + 'WnNo', value]))}]}});
  };
  await syncServiceHallDraws(env.HALL_DB, new Date('2026-07-08T04:00:00.000Z'), fixtureFetch);
  const confirmed = await readHallStats(env.HALL_DB);
  assert.equal(confirmed.compared, 4);
  assert.equal(confirmed.matches, 3);
  assert.equal(confirmed.byGame.powerball.byTier[9], 1);
  assert.equal(confirmed.byGame.mega.byTier[1], 1);

  corrected = true;
  await syncServiceHallDraws(env.HALL_DB, new Date('2026-07-08T05:00:00.000Z'), fixtureFetch);
  const updated = await readHallStats(env.HALL_DB);
  assert.equal(updated.compared, 4);
  assert.equal(updated.byGame.powerball.byTier[1], 1);
  assert.equal(updated.byGame.powerball.byTier[2], 1);
  assert.equal(updated.byGame.powerball.byTier[9], 0);
  assert.equal(updated.byGame.lotto645.matches, 0);
});

test('US private data expires only after a valid comparison and a full seven days', async()=>{
  const {sqlite,env}=setup();
  sqlite.exec(readFileSync(new URL('../migrations/0008_hall_retention.sql',import.meta.url),'utf8'));
  const {cleanupHall,comparePrivateIssuances}=await import('../server/hall-retention.js');
  const drawCutoff='2026-07-07T02:59:00.000Z';
  sqlite.prepare('INSERT INTO service_hall_us_issuances VALUES (?,?,?,?,?,?,?)')
    .run('entry','powerball',20260706,drawCutoff,'[1,2,3,4,5]',6,'2026-07-06T20:00:00.000Z');
  sqlite.prepare('INSERT INTO hall_private_payloads VALUES (?,?,?,?,?,?)')
    .run('entry','receipt','powerball','private dream','{}','[]');
  const old=new Date('2026-07-15T00:00:00Z');
  await comparePrivateIssuances(env.HALL_DB,old);
  await cleanupHall(env.HALL_DB,old);
  assert.ok(sqlite.prepare('SELECT id FROM hall_private_payloads').get());
  sqlite.prepare('INSERT INTO service_hall_verified_draws VALUES (?,?,?,?,?,?)')
    .run('powerball',20260706,drawCutoff,'[1,2,3,4,5]',6,'2026-07-07T03:15:00.000Z');
  await cleanupHall(env.HALL_DB,old);
  assert.ok(sqlite.prepare('SELECT id FROM hall_private_payloads').get());
  const compared=new Date('2026-07-07T03:20:00Z');
  await comparePrivateIssuances(env.HALL_DB,compared);
  assert.equal(sqlite.prepare('SELECT tier FROM hall_retention_us_outcomes').get().tier,1);
  await cleanupHall(env.HALL_DB,new Date('2026-07-14T03:19:59Z'));
  assert.ok(sqlite.prepare('SELECT id FROM hall_private_payloads').get());
  await cleanupHall(env.HALL_DB,old);
  assert.equal(sqlite.prepare('SELECT id FROM hall_private_payloads').get(),undefined);
  const stats=await readHallStats(env.HALL_DB);
  assert.equal(stats.issued,1);
  assert.equal(stats.byGame.powerball.byTier[1],1);
  sqlite.close();
});
