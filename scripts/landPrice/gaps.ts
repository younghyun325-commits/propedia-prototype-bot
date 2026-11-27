/**
 * P58 `npm run list:land-price-gaps` — 공시지가 자료가 없는 단지·필지가 여러 개인 단지 목록 → docs/review/LAND_PRICE_TODO.md
 * (MEDIA_TODO.md와 같은 방식, 손으로 고치지 않음, verify 밖, 네트워크 없음). 결과 파일(complex-land-price.json)만 읽는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { LandPriceFile } from '../../src/data/landPrice';
import { landPricePaths } from './io';

interface Named {
  id: string;
  name: string;
  kind: '아파트' | '오피스텔';
  dong: string;
}

export function gapsMarkdown(file: LandPriceFile, names: ReadonlyMap<string, Named>): string {
  const rows = Object.entries(file.complexes).map(([id, v]) => ({ id, ...v, n: names.get(id) }));
  const has = (p: string) => (file.parcels[p]?.length ?? 0) > 0;
  const byName = (a: { id: string; n?: Named }, b: { id: string; n?: Named }) => (a.n?.name ?? a.id).localeCompare(b.n?.name ?? b.id, 'ko') || a.id.localeCompare(b.id);
  const noRep = rows.filter((r) => !r.rep_pnu).sort(byName);
  const repNo = rows.filter((r) => r.rep_pnu && !has(r.rep_pnu)).sort(byName);
  const multi = rows.filter((r) => r.pnus.length > 1).sort(byName);
  const lastYear = (p: string) => file.parcels[p]?.at(-1)?.year ?? null;
  const ended = rows.filter((r) => r.rep_pnu && has(r.rep_pnu) && lastYear(r.rep_pnu)! < file.source.year_to).sort(byName);
  const cell = (r: (typeof rows)[number]) => `| ${r.id} | ${r.n?.name ?? '(이름 없음)'} | ${r.n?.kind ?? ''} | ${r.n?.dong ?? ''} |`;
  return [
    '# 공시지가 자료가 없는 단지(P58)',
    '',
    '`npm run list:land-price-gaps`가 만든다(손으로 고치지 않음). 자료는 서울 열린데이터광장 OA-1180(공시지가 연도별 파일)을 `npm run fetch:land-price`로 한 번 받아 단지 필지로 거른 것(D207).',
    `단지 카드는 **대표 필지(단지 자료의 대표 지번)** 값을 보여 준다. 필지가 여러 개인 단지는 평균을 내지 않고 "단지 안 필지마다 값이 다를 수 있어요"를 붙인다.`,
    '',
    `- 기간: ${file.source.year_from}~${file.source.year_to}년 · 받은 날 ${file.source.fetched_on}`,
    `- 단지 ${file.counts.complexes}곳 중 대표 필지 값 있음 ${file.counts.with_data}곳 · 대표 필지 없음 ${file.counts.no_rep_pnu}곳 · 대표 필지 값 없음 ${file.counts.rep_no_data}곳 · 필지 여러 개 ${file.counts.multi_parcel}곳`,
    '',
    `## 대표 필지(PNU)가 없는 단지 ${noRep.length}곳`,
    '',
    '단지 자료에 대표 지번이 없어 연결하지 않았다(새 주소 매칭을 만들지 않음).',
    '',
    '| 단지 id | 이름 | 종류 | 법정동 |',
    '|---|---|---|---|',
    ...noRep.map(cell),
    '',
    `## 대표 필지 값이 없는 단지 ${repNo.length}곳`,
    '',
    'OA-1180 어느 해 파일에도 그 PNU가 없다(필지 분할·합병으로 번호가 바뀌었거나, 단지 자료의 PNU가 공시지가 필지와 다를 수 있음).',
    '',
    '| 단지 id | 이름 | 종류 | 법정동 | 대표 PNU | 다른 단지 필지 값 |',
    '|---|---|---|---|---|---|',
    ...repNo.map((r) => `${cell(r)} ${r.rep_pnu} | ${r.pnus.filter((p) => p !== r.rep_pnu && has(p)).length}개 |`),
    '',
    `## 대표 필지 자료가 ${file.source.year_to}년보다 일찍 끝나는 단지 ${ended.length}곳`,
    '',
    `그 뒤 해 파일에 이 필지 번호가 없다(카드에는 "이 필지 번호의 자료는 n년까지예요" 한 줄 — 다른 필지로 바꾸지 않음, D217). 단지 자료의 대표 지번을 고칠지는 사람이 정한다(data-src/complex-pnu-overrides.yaml).`,
    '',
    `| 단지 id | 이름 | 종류 | 법정동 | 대표 PNU 마지막 해 | ${file.source.year_to}년 값이 있는 다른 단지 필지 |`,
    '|---|---|---|---|---|---|',
    ...ended.map((r) => `${cell(r)} ${lastYear(r.rep_pnu!)} | ${r.pnus.filter((p) => p !== r.rep_pnu && lastYear(p) === file.source.year_to).length}개 |`),
    '',
    `## 필지가 여러 개인 단지 ${multi.length}곳`,
    '',
    '| 단지 id | 이름 | 종류 | 법정동 | 필지 수 | 값 있는 필지 |',
    '|---|---|---|---|---|---|',
    ...multi.map((r) => `${cell(r)} ${r.pnus.length} | ${r.pnus.filter(has).length} |`),
    '',
  ].join('\n');
}

function main(): void {
  const root = process.cwd();
  const p = landPricePaths(root);
  if (!fs.existsSync(p.out)) {
    console.error('list:land-price-gaps: public/data/gangnam/complex-land-price.json이 없어요(npm run build:land-price)');
    process.exit(1);
  }
  const file = JSON.parse(fs.readFileSync(p.out, 'utf8')) as LandPriceFile;
  const apt = JSON.parse(fs.readFileSync(p.complexes, 'utf8')) as { complexes: { complex_id: string; name: string; dong_name: string }[] };
  const oft = JSON.parse(fs.readFileSync(p.officetels, 'utf8')) as { complexes: { officetel_id: string; name: string; dong_name: string }[] };
  const names = new Map<string, Named>();
  for (const c of apt.complexes) names.set(c.complex_id, { id: c.complex_id, name: c.name, kind: '아파트', dong: c.dong_name });
  for (const c of oft.complexes) names.set(c.officetel_id, { id: c.officetel_id, name: c.name, kind: '오피스텔', dong: c.dong_name });
  fs.writeFileSync(p.todo, gapsMarkdown(file, names));
  console.log(`list:land-price-gaps: 대표 필지 없음 ${file.counts.no_rep_pnu} · 값 없음 ${file.counts.rep_no_data} · 필지 여러 개 ${file.counts.multi_parcel} → ${path.relative(root, p.todo)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
