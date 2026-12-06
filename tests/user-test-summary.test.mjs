import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, summariseTasks, susScore, toMarkdown } from '../scripts/user-test-summary.mjs';

test('user test sheet: rates, medians, example rows skipped and SUS scoring', () => {
  const rows = parseCsv([
    'participant,group,age_band,task,mode,time_sec,completed,independent,help,help_reason,correction_success,wrong_confirm,voice_retries,seq,notes',
    'P00,일반,20대,T1,touch,10,Y,Y,N,,NA,N,0,7,예시 행',
    'P01,일반,20대,T1,touch,40,Y,Y,N,,NA,N,0,6,',
    'P02,고령,70대,T1,touch,80,Y,N,Y,"온도 버튼을 못 찾음, 직원 호출",NA,N,0,3,',
    'P01,일반,20대,T3,voice,30,Y,Y,N,,Y,N,2,5,',
    'P02,고령,70대,T3,voice,,N,N,Y,음성 인식 실패,N,Y,4,2,"잘못 확정"',
  ].join('\r\n'));
  assert.equal(rows.length, 5); assert.equal(rows[2].help_reason, '온도 버튼을 못 찾음, 직원 호출');
  const summary = summariseTasks(rows);
  assert.equal(summary.participants, 2);
  const [t1, t3] = summary.tasks;
  assert.equal(t1.attempts, 2); assert.equal(t1.independent, 1); assert.equal(t1.medianTime, 60); assert.equal(t1.help, 1);
  assert.equal(t3.correction.ok, 1); assert.equal(t3.correction.total, 1 + 1); assert.equal(t3.wrongConfirm, 1); assert.equal(t3.voiceRetries, 3);
  assert.equal(susScore({ q1: 5, q2: 1, q3: 5, q4: 1, q5: 5, q6: 1, q7: 5, q8: 1, q9: 5, q10: 1 }), 100);
  assert.equal(susScore({ q1: 3, q2: 3, q3: 3, q4: 3, q5: 3, q6: 3, q7: 3, q8: 3, q9: 3, q10: 3 }), 50);
  assert.equal(susScore({ q1: 6 }), null);
  const md = toMarkdown(summary, [{ participant: 'P01', q1: 4, q2: 2, q3: 4, q4: 1, q5: 4, q6: 2, q7: 5, q8: 2, q9: 4, q10: 1 }]);
  assert.match(md, /\| T1 \| 2 \| 50% \(1\/2\) \| 60초 \|/);
  assert.match(md, /SUS 점수: 중앙값 82\.5점/);
});
