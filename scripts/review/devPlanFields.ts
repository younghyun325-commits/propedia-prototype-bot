/**
 * DS12-C C1(D598) `npm run list:dev-plan-fields` — 개발 계획 패널 자료(plans.json)에서 사업마다 무엇이 있고 없는지 표 →
 * docs/review/DEV_PLAN_FIELDS.md(커밋, 네트워크 없음, 실행 시각 없음). 빈 칸이 많은 사업부터.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { RedevPlan, RedevPlansFile } from '../../src/data/redevPlans';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'docs', 'review', 'DEV_PLAN_FIELDS.md');

const COLS: { key: string; label: string; has: (p: RedevPlan) => string | null }[] = [
  { key: 'floors', label: '층수', has: (p) => (p.numbers.floors ? `${p.numbers.floors.value}층` : null) },
  { key: 'households', label: '세대수', has: (p) => (p.numbers.households ? `${p.numbers.households.value}(${p.numbers.households.source === 'oa' ? '추진현황' : '고시'})` : null) },
  { key: 'buildings', label: '동수', has: (p) => (p.numbers.buildings ? String(p.numbers.buildings.value) : null) },
  { key: 'far', label: '용적률', has: (p) => (p.numbers.far ? `${p.numbers.far.value}%` : null) },
  { key: 'bcr', label: '건폐율', has: (p) => (p.numbers.bcr ? `${p.numbers.bcr.value}%` : null) },
  { key: 'stage', label: '단계', has: (p) => p.stage_code },
  { key: 'history', label: '연혁', has: (p) => (p.history.length ? `${p.history.length}개` : null) },
  { key: 'sources', label: '근거', has: (p) => (p.sources.length ? `${p.sources.length}개` : null) },
];

export function devPlanFieldsMarkdown(file: RedevPlansFile): string {
  const rows = file.plans.map((p) => {
    const cells = COLS.map((c) => c.has(p));
    return { p, cells, empty: cells.filter((x) => x === null).length };
  });
  rows.sort((a, b) => b.empty - a.empty || a.p.name.localeCompare(b.p.name, 'ko'));
  const count = (i: number) => rows.filter((r) => r.cells[i] !== null).length;
  const out = [
    '# 개발 계획 패널 자료 점검(DS12-C C1, D598)',
    '',
    '`npm run list:dev-plan-fields`가 public/data/gangnam/redev/plans.json에서 만든 표다(손으로 고치지 않음). 빈 칸이 많은 사업부터.',
    `자료 기준일 ${file.as_of ?? '모름'} · 사업 ${file.plans.length}곳(서울시 정비사업 추진현황 OA-22856 강남구 줄).`,
    '',
    '- 층수·용적률·건폐율은 고시 숫자가 등록된 사업(미래 사업 자료 — 지금 은마·도곡개포한신)만 있다. 다른 사업은 공식 고시를 찾아 등록하기 전까지 비어 있다.',
    '- 세대수는 고시가 있으면 고시 값, 없으면 추진현황의 건립세대수 총합계(0이면 정해지지 않음 → 빈 칸). 동수는 어느 공식 자료에도 없어 모두 빈 칸.',
    '- 연혁은 추진현황 단계 날짜 + 고시 날짜. 자료 기준일 뒤 날짜(예정일)는 넣지 않는다.',
    '- 한양7차·대청마을 북측 모아타운은 추진현황 목록에 없는 고시 구역이라 이 표 밖(지도에서 누르면 고시 구역 카드).',
    '',
    `| 사업 | 빈 칸 | ${COLS.map((c) => c.label).join(' | ')} |`,
    `|---|---|${COLS.map(() => '---').join('|')}|`,
    ...rows.map((r) => `| ${r.p.name} | ${r.empty} | ${r.cells.map((c) => c ?? '—').join(' | ')} |`),
    '',
    `| 칸 | 있는 사업 |`,
    `|---|---|`,
    ...COLS.map((c, i) => `| ${c.label} | ${count(i)} / ${rows.length} |`),
    '',
  ];
  return out.join('\n');
}

function main(): void {
  const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'redev', 'plans.json'), 'utf8')) as RedevPlansFile;
  const md = devPlanFieldsMarkdown(file);
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== md) {
      console.error('list:dev-plan-fields --check: docs/review/DEV_PLAN_FIELDS.md가 자료와 달라요 — npm run list:dev-plan-fields');
      process.exit(1);
    }
    return;
  }
  fs.writeFileSync(OUT, md);
  console.log(`list:dev-plan-fields: ${file.plans.length}곳 → docs/review/DEV_PLAN_FIELDS.md`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(path.join(ROOT, 'scripts', 'review', 'devPlanFields.ts'))) main();
