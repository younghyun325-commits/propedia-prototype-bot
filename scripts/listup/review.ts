/**
 * A04 J-2 `npm run review:listup` — 프리셋 8개(N1~N4 원래 판 + 모두 확인됨 판)를 리스트업 엔진으로 돌려
 * docs/review/LISTUP_PRESETS.md(자동 생성)와 기대 결과 tests/listup/expected/<preset>.json을 쓴다.
 * `-- --check`면 쓰지 않고 기대 결과(남은 단지 id 순서, 빠진 단지 id와 이유 코드)와 다르면 실패(verify 단계). 기대 결과 파일의 human_checked는 그대로 둔다(H-68).
 * 네트워크 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/env';
import { loadListupData } from './loadData';
import { listupPresets, REVIEW_TODAY, type ListupPreset } from './presets';
import { listupRun } from '../../src/engine/listup/run';
import { toFitColor } from '../../src/engine/listup/color';
import type { ListupData, ListupResult, PriceBasis } from '../../src/engine/listup/types';

export const EXPECTED_DIR = (root: string) => path.join(root, 'tests', 'listup', 'expected');
export const REVIEW_DOC = (root: string) => path.join(root, 'docs', 'review', 'LISTUP_PRESETS.md');

export interface ExpectedFile {
  human_checked: string | null;
  preset: string;
  items: string[];
  /** "단지 id 이유코드,이유코드" */
  excluded: string[];
  /** A05-0 가격 묶음별 개수(아파트·오피스텔 따로) */
  price_groups: Record<string, { apt: number; officetel: number }>;
}

export function priceGroupCounts(r: ListupResult): ExpectedFile['price_groups'] {
  const out: ExpectedFile['price_groups'] = {};
  for (const x of r.items) {
    const g = (out[x.priceGroup] ??= { apt: 0, officetel: 0 });
    g[x.type === 'apt' ? 'apt' : 'officetel'] += 1;
  }
  return out;
}

export const expectedOf = (preset: string, r: ListupResult, humanChecked: string | null): ExpectedFile => ({
  human_checked: humanChecked,
  preset,
  price_groups: priceGroupCounts(r),
  items: r.items.map((x) => x.cx_id),
  excluded: r.excluded.map((x) => `${x.cx_id} ${x.reasons.map((y) => y.code).join(',')}`).sort(),
});
export const expectedText = (e: ExpectedFile) => `${JSON.stringify(e, null, 1)}\n`;

const eok = (man: number) => `${(man / 10_000).toFixed(2)}억`;
const basisText = (b: PriceBasis | null) =>
  !b ? '평형 자료 없음' : b.kind === 'estimate' ? `추정 ${eok(b.low80)}~${eok(b.high80)}(${b.area}, 등급 ${b.grade ?? '-'})` : b.kind === 'trades' ? `실거래 중앙값 ${eok(b.median)}(${b.area}, ${b.count}건)` : `가격 확인 불가(${b.area})`;

export function runPresets(root: string, data: ListupData = loadListupData(root)): { preset: ListupPreset; result: ListupResult }[] {
  return listupPresets(root).map((preset) => ({ preset, result: listupRun(preset.profile, data, { today: REVIEW_TODAY }) }));
}

export function reviewDoc(runs: ReturnType<typeof runPresets>, data: ListupData): string {
  const byId = new Map(data.master.complexes.map((c) => [c.cx_id, c]));
  const label = (id: string) => data.conditions.conditions.find((c) => c.id === id)?.label ?? id;
  const L: string[] = [
    '# 리스트업 프리셋 검토(A04 — `npm run review:listup`이 만든 파일, 손으로 고치지 않음)',
    '',
    `기준일 ${REVIEW_TODAY} · 단지 마스터 ${data.master.built_at} · 엔진 src/engine/listup · 설명 docs/pivot/LISTUP_ENGINE.md.`,
    '영현 님이 4개 프리셋 결과가 상식에 맞는지 보고 `tests/listup/expected/<preset>.json`의 `human_checked`에 날짜를 넣는다(관문 H-68).',
    '"(원래 판)"은 A02 프리셋 그대로(추론 값은 확인 전 — 하드 필터에 안 씀), "(모두 확인됨)"은 같은 값을 모두 확인한 판이다. 점수·순위가 아니라 조건 충족 순이다.',
  ];
  for (const { preset, result: r } of runs) {
    L.push('', `## ${preset.id} ${preset.name}`, '');
    const m = preset.profile.money;
    L.push(`- 최대 매입가 구간: ${m ? `${eok(m.lowMan)} ~ ${eok(m.highMan)}(대출 ${m.loan ? '씀' : '안 씀'}${m.unverified ? ' · 대출 규칙 확인 전' : ''})` : '없음(돈 칸 확인 전 또는 계산 불가)'}`);
    L.push(`- 쓴 확인된 값: ${r.usedProfile.map((u) => `${u.field}=${JSON.stringify(u.value)}`).join(' · ') || '없음'}`);
    L.push(`- 안 쓴 값: ${r.ignoredProfile.map((u) => `${u.field}(${u.reason === 'unconfirmed' ? '확인 전' : u.reason === 'empty' ? '비어 있음' : '같은 뜻 조건 없음'})`).join(' · ') || '없음'}`);
    L.push(`- 정렬: ${r.sortSentence}`);
    L.push(`- 건너뛴 조건: ${r.skippedConditions.map((s) => `${label(s.id)}(${s.reason === 'no_threshold' ? '기준 미정' : s.reason === 'off_by_default' ? '기본 꺼짐' : '프로필 값 없음'})`).join(' · ') || '없음'}`);
    L.push(`- 자료 기준일: ${Object.entries(r.dataAsOf).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
    const reasonCount = new Map<string, number>();
    for (const x of r.excluded) for (const y of x.reasons) reasonCount.set(y.code, (reasonCount.get(y.code) ?? 0) + 1);
    L.push(`- **남은 단지 ${r.counts.items}곳 / 빠진 단지 ${r.counts.excluded}곳**(전체 ${r.counts.total}) — 빠진 이유(겹쳐 셈): ${[...reasonCount].map(([k, v]) => `${k} ${v}`).join(' · ') || '없음'}`);
    const pg = priceGroupCounts(r);
    const PG_NAME: Record<string, string> = { known_fit: '예산 안에서 맞는 단지', unknown_only: '가격 자료가 없는 단지', no_budget: '돈 구간 없음(묶음 안 나눔)' };
    L.push(`- 가격 묶음(A05-0): ${Object.entries(pg).map(([k, v]) => `${PG_NAME[k] ?? k} 아파트 ${v.apt} · 오피스텔 ${v.officetel}`).join(' / ') || '없음'}`);
    L.push('', '| # | 단지 | 법정동 | 맞는 평형대 | 가격 기준 | ✓/✗/? | ✓ 조건 | ✗ 조건 | 색 |', '|---:|---|---|---|---|---|---|---|---|');
    r.items.slice(0, 15).forEach((x, i) =>
      L.push(
        `| ${i + 1} | ${x.name}${x.gradeCap ? `(등급 상한 ${x.gradeCap})` : ''} | ${x.dong_name} | ${x.fitAreas.join('·') || '-'} | ${basisText(x.priceBasis)}${x.priceNote === 'range_overlap' ? ' 여유 없음' : x.priceNote === 'known_areas_over_budget' ? ' 아는 평형 예산 초과' : ''} | ${x.metCount}/${x.unmetCount}/${x.unknownCount} | ${x.conds.filter((c) => c.state === 'met').map((c) => label(c.id)).join('·') || '-'} | ${x.conds.filter((c) => c.state === 'unmet').map((c) => label(c.id)).join('·') || '-'} | ${toFitColor(x, m)} |`,
      ),
    );
    L.push('', '빠진 단지 중 세대수 많은 10곳:', '', '| 단지 | 세대수 | 이유 |', '|---|---:|---|');
    const big = [...r.excluded].sort((a, b) => (byId.get(b.cx_id)?.households ?? -1) - (byId.get(a.cx_id)?.households ?? -1) || (a.cx_id < b.cx_id ? -1 : 1)).slice(0, 10);
    for (const x of big) L.push(`| ${x.name} | ${byId.get(x.cx_id)?.households ?? '-'} | ${x.reasons.map((y) => `${y.code}: ${y.detail}${y.rule_status ? `(${y.rule_status === 'verified' ? '확인됨' : '확인 전'})` : ''}`).join(' / ')} |`);
    L.push('', `완화 제안: ${r.relax.length ? r.relax.map((x) => x.sentence).join(' / ') : (r.relaxNote ?? '남은 단지가 3곳 이상이라 계산하지 않음')}`);
  }
  return `${L.join('\n')}\n`;
}

function main(): number {
  const data = loadListupData(ROOT);
  const runs = runPresets(ROOT, data);
  const check = process.argv.includes('--check');
  const dir = EXPECTED_DIR(ROOT);
  const problems: string[] = [];
  for (const { preset, result } of runs) {
    const file = path.join(dir, `${preset.id}.json`);
    const cur = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as ExpectedFile) : null;
    const next = expectedOf(preset.id, result, cur?.human_checked ?? null);
    if (check) {
      if (!cur) problems.push(`${preset.id}: 기대 결과 파일이 없어요`);
      else if (JSON.stringify(cur.items) !== JSON.stringify(next.items)) problems.push(`${preset.id}: 남은 단지(순서 포함)가 기대 결과와 달라요`);
      else if (JSON.stringify(cur.excluded) !== JSON.stringify(next.excluded)) problems.push(`${preset.id}: 빠진 단지·이유가 기대 결과와 달라요`);
      else if (JSON.stringify(cur.price_groups) !== JSON.stringify(next.price_groups)) problems.push(`${preset.id}: 가격 묶음 개수가 기대 결과와 달라요`);
    } else {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, expectedText(next));
    }
  }
  const doc = reviewDoc(runs, data);
  if (check) {
    const cur = fs.existsSync(REVIEW_DOC(ROOT)) ? fs.readFileSync(REVIEW_DOC(ROOT), 'utf8') : null;
    if (cur !== doc) problems.push('docs/review/LISTUP_PRESETS.md가 지금 결과와 달라요');
    for (const p of problems) console.error(`review:listup 실패: ${p} — npm run review:listup 뒤 결과를 확인하세요`);
    if (!problems.length) console.log(`review:listup --check 통과(프리셋 ${runs.length}개)`);
    return problems.length ? 1 : 0;
  }
  fs.writeFileSync(REVIEW_DOC(ROOT), doc);
  for (const { preset, result: r } of runs) console.log(`${preset.id}: 남음 ${r.counts.items} · 빠짐 ${r.counts.excluded}`);
  return 0;
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) process.exitCode = main();
