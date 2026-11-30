/**
 * A03b D-2 `npm run build:holidays` — data-src/raw/holidays/<YYYY>-<MM>.json(fetch:holidays 원본) → data-src/holidays.yaml(커밋) + src/data/calls/holidays.json(엔진이 읽는 같은 목록).
 * 네트워크 없음. "휴일 여부"(isHoliday)가 Y인 날만, 이름에 '대체'가 있으면 kind substitute, 같은 날짜가 두 번이면 하나로 합치고 이름을 '·'로 잇는다.
 * 원본이 24개(2026·2027 × 12달)가 아니면 아무것도 쓰지 않는다(짐작해 채우지 않음). 검사는 holidayProblems(테스트 공용).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { ROOT } from '../lib/env';
import { HOLIDAY_RAW, HOLIDAY_YEARS } from './fetch-holidays';

export interface HolidayDay {
  date: string;
  name: string;
  kind: 'holiday' | 'substitute';
}
export interface HolidaysFile {
  source: string;
  fetched_on: string;
  years: number[];
  days: HolidayDay[];
}

export const HOLIDAYS_YAML = (root: string) => path.join(root, 'data-src', 'holidays.yaml');
export const HOLIDAYS_JSON = (root: string) => path.join(root, 'src', 'data', 'calls', 'holidays.json');
export const HOLIDAY_SOURCE = '한국천문연구원 특일 정보(공공데이터포털)';

type RawItem = { dateName?: unknown; isHoliday?: unknown; locdate?: unknown };

/** 한 달 원본 응답 → 항목(item이 하나면 객체, 여럿이면 배열, 없으면 빈 글) */
export function itemsOf(body: string): RawItem[] {
  const j = JSON.parse(body) as { response?: { body?: { items?: unknown } } };
  const items = j.response?.body?.items;
  if (!items || typeof items !== 'object') return [];
  const it = (items as { item?: unknown }).item;
  if (!it) return [];
  return (Array.isArray(it) ? it : [it]) as RawItem[];
}

export function buildHolidays(bodies: readonly string[], fetchedOn: string, years: readonly number[] = HOLIDAY_YEARS): HolidaysFile {
  const byDate = new Map<string, HolidayDay>();
  for (const b of bodies) {
    for (const it of itemsOf(b)) {
      if (String(it.isHoliday) !== 'Y') continue;
      const d = String(it.locdate);
      if (!/^\d{8}$/.test(d)) throw new Error(`locdate 모양이 달라요: ${d}`);
      const date = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
      const name = String(it.dateName ?? '').trim();
      const kind: HolidayDay['kind'] = name.includes('대체') ? 'substitute' : 'holiday';
      const prev = byDate.get(date);
      if (prev) {
        if (!prev.name.split('·').includes(name)) prev.name = `${prev.name}·${name}`;
        if (kind === 'holiday') prev.kind = 'holiday';
      } else byDate.set(date, { date, name, kind });
    }
  }
  return { source: HOLIDAY_SOURCE, fetched_on: fetchedOn, years: [...years], days: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)) };
}

/** 형식 검사: 날짜 형식, 중복 없음, 연도마다 있음, 연도별 10~25건 */
export function holidayProblems(f: HolidaysFile): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const d of f.days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || Number.isNaN(Date.parse(`${d.date}T00:00:00Z`))) out.push(`날짜 형식: ${d.date}`);
    if (seen.has(d.date)) out.push(`같은 날짜 두 번: ${d.date}`);
    seen.add(d.date);
    if (!d.name) out.push(`이름 없음: ${d.date}`);
    if (d.kind !== 'holiday' && d.kind !== 'substitute') out.push(`kind: ${d.date}`);
  }
  for (const y of f.years) {
    const n = f.days.filter((d) => d.date.startsWith(`${y}-`)).length;
    if (n < 10 || n > 25) out.push(`${y}년 ${n}건 — 10~25건 밖(응답을 잘못 읽었을 수 있어요)`);
  }
  return out;
}

function main(): number {
  const dir = HOLIDAY_RAW(ROOT);
  const files = HOLIDAY_YEARS.flatMap((y) => Array.from({ length: 12 }, (_, i) => path.join(dir, `${y}-${String(i + 1).padStart(2, '0')}.json`)));
  const missing = files.filter((f) => !fs.existsSync(f));
  if (missing.length) {
    console.log(`build:holidays: 원본 ${files.length - missing.length}/${files.length}개 — npm run fetch:holidays로 다 받은 뒤 다시 실행하세요. 아무것도 쓰지 않았어요.`);
    return 1;
  }
  const fetchedOn = files.map((f) => fs.statSync(f).mtime).sort((a, b) => b.getTime() - a.getTime())[0]!;
  const day = new Date(fetchedOn.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const out = buildHolidays(files.map((f) => fs.readFileSync(f, 'utf8')), day);
  const problems = holidayProblems(out);
  if (problems.length) {
    console.error(`build:holidays 실패:\n  ${problems.join('\n  ')}`);
    return 1;
  }
  const head = '# npm run build:holidays가 만든 파일(손으로 고치지 않음). 원본 data-src/raw/holidays/(git 제외, npm run fetch:holidays)\n';
  fs.writeFileSync(HOLIDAYS_YAML(ROOT), head + YAML.stringify(out, { lineWidth: 0 }));
  fs.mkdirSync(path.dirname(HOLIDAYS_JSON(ROOT)), { recursive: true });
  fs.writeFileSync(HOLIDAYS_JSON(ROOT), `${JSON.stringify({ status: 'ok', ...out }, null, 1)}\n`);
  for (const y of out.years) {
    const ds = out.days.filter((d) => d.date.startsWith(`${y}-`));
    console.log(`build:holidays: ${y}년 ${ds.length}건(대체공휴일 ${ds.filter((d) => d.kind === 'substitute').length})`);
  }
  return 0;
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) process.exitCode = main();
