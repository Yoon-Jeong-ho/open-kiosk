// Summarises a user test record sheet (docs/user-test/tasks.csv) and optional SUS answers into Markdown tables.
// Usage: node scripts/user-test-summary.mjs docs/user-test/tasks.csv [docs/user-test/sus.csv]
// Definitions follow docs/USER_TEST_PLAN.md. Example rows (notes containing "예시") are skipped.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export function parseCsv(text) {
  const rows = []; let row = []; let field = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((v) => v.trim()));
  if (!head) return [];
  const keys = head.map((h) => h.trim().replace(/^﻿/, ''));
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

const yes = (v) => /^(y|yes|o|1|예)$/i.test(v);
const median = (values) => {
  const s = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}% (${n}/${d})` : '—');
const num = (v) => (v === '' || v === undefined ? NaN : Number(v));

export function summariseTasks(rows) {
  const real = rows.filter((r) => !/예시/.test(r.notes || ''));
  const groups = new Map();
  for (const r of real) { if (!groups.has(r.task)) groups.set(r.task, []); groups.get(r.task).push(r); }
  const line = (task, list) => {
    const corrections = list.filter((r) => r.correction_success && r.correction_success.toUpperCase() !== 'NA');
    return {
      task, attempts: list.length,
      participants: new Set(list.map((r) => r.participant)).size,
      independent: list.filter((r) => yes(r.completed) && yes(r.independent)).length,
      completed: list.filter((r) => yes(r.completed)).length,
      medianTime: median(list.filter((r) => yes(r.completed)).map((r) => num(r.time_sec))),
      help: list.filter((r) => yes(r.help)).length,
      correction: { ok: corrections.filter((r) => yes(r.correction_success)).length, total: corrections.length },
      wrongConfirm: list.filter((r) => yes(r.wrong_confirm)).length,
      voiceRetries: median(list.filter((r) => r.mode === 'voice').map((r) => num(r.voice_retries))),
      seq: median(list.map((r) => num(r.seq))),
      helpReasons: list.map((r) => r.help_reason).filter(Boolean),
    };
  };
  const tasks = [...groups].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })).map(([task, list]) => line(task, list));
  return { tasks, overall: line('전체', real), participants: new Set(real.map((r) => r.participant)).size };
}

// SUS: odd items score-1, even items 5-score, sum × 2.5 (0–100).
export function susScore(answer) {
  let sum = 0;
  for (let i = 1; i <= 10; i++) {
    const v = num(answer[`q${i}`]);
    if (!Number.isInteger(v) || v < 1 || v > 5) return null;
    sum += i % 2 ? v - 1 : 5 - v;
  }
  return sum * 2.5;
}

export function toMarkdown({ tasks, overall, participants }, sus = []) {
  const fmt = (v, unit = '') => (v === null ? '—' : `${Math.round(v * 10) / 10}${unit}`);
  const out = [`참여자 ${participants}명, 과업 시도 ${overall.attempts}건`, '',
    '| 과업 | 시도 | 독립 완료율 | 완료 소요 시간(중앙값) | 도움 요청 | 오류 수정 성공 | 잘못된 최종 확정 | 음성 재시도(중앙값) | 과업 난이도 SEQ(중앙값, 7점) |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |'];
  for (const t of [...tasks, overall]) {
    out.push(`| ${t.task} | ${t.attempts} | ${pct(t.independent, t.attempts)} | ${fmt(t.medianTime, '초')} | ${t.help} | ${pct(t.correction.ok, t.correction.total)} | ${t.wrongConfirm} | ${fmt(t.voiceRetries, '회')} | ${fmt(t.seq)} |`);
  }
  const reasons = overall.helpReasons;
  if (reasons.length) out.push('', '도움 요청 이유: ' + reasons.map((r) => `“${r}”`).join(', '));
  const scores = sus.map((a) => ({ participant: a.participant, score: susScore(a) })).filter((s) => s.score !== null);
  if (scores.length) out.push('', `SUS 점수: 중앙값 ${fmt(median(scores.map((s) => s.score)))}점, 응답 ${scores.length}명 (${scores.map((s) => `${s.participant} ${s.score}`).join(', ')})`);
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [tasksPath, susPath] = process.argv.slice(2);
  if (!tasksPath) { console.error('사용법: node scripts/user-test-summary.mjs tasks.csv [sus.csv]'); process.exit(1); }
  const rows = parseCsv(await readFile(tasksPath, 'utf8'));
  const sus = susPath ? parseCsv(await readFile(susPath, 'utf8')) : [];
  console.log(toMarkdown(summariseTasks(rows), sus));
}
