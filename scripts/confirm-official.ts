/**
 * 공시가격 열 배치 확정(P5.3 A-2 경로 2: 직접 대조)
 *   npm run confirm:official -- --make    2026 TXT에서 서로 다른 단지 3곳의 호 3개를 골라 대조 양식을 만든다
 *                                         (data-src/manual/official-apt-check.yaml, 이미 있으면 --force가 있어야 덮어씀)
 *   npm run confirm:official              양식의 actual_* 값과 추정 배치로 읽은 값을 대조한다.
 *                                         3개 모두 일치하면 official-apt-layout.yaml을 confirmed: true,
 *                                         confirmed_by: 'manual_check'로 바꾼다. 하나라도 다르면 틀린 열을 출력하고 멈춘다.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';
import iconv from 'iconv-lite';
import YAML from 'yaml';
import { EXTRACTED_DIR, prepareInputs, readLayout } from './fetch-official-prices';
import {
  parseRow,
  resolveColumns,
  splitLine,
  type OfficialLayout,
  type OfficialUnit,
} from './gangnam/official';
import {
  CheckFileSchema,
  checkFileText,
  compareCheck,
  confirmLayoutText,
  type CheckEntry,
} from './gangnam/officialCheck';
import { P, relPath, todayKst } from './gangnam/common';

export const CHECK_FILE = path.join(P.manual, 'official-apt-check.yaml');

async function eachLine(
  file: string,
  layout: OfficialLayout,
  fn: (cells: string[], line: number) => boolean | void,
) {
  const input = fs.createReadStream(file).pipe(iconv.decodeStream(layout.encoding));
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  let n = 0;
  for await (const line of rl) {
    n++;
    if (!line.trim()) continue;
    if (fn(splitLine(line, layout.delimiter), n) === false) {
      rl.close();
      break;
    }
  }
}

interface Cand {
  unit: OfficialUnit;
  cells: string[];
  line: number;
  file: string;
}

async function make(force: boolean) {
  if (fs.existsSync(CHECK_FILE) && !force) {
    console.error(`${relPath(CHECK_FILE)}이 이미 있어요(덮어쓰려면 -- --make --force)`);
    process.exit(1);
  }
  const layout = readLayout();
  if (layout.header) throw new Error('헤더 있는 파일은 경로 1(header_csv)로 확정합니다');
  const files = prepareInputs(layout);
  if (!files.length) throw new Error(`${relPath(P.officialApt)}에 공시가격 파일이 없어요`);
  const { cols } = resolveColumns(layout, null);
  const groups = new Map<string, Cand[]>();
  for (const f of files) {
    await eachLine(f, layout, (cells, line) => {
      const r = parseRow(cells, cols, layout);
      if (r.kind !== 'unit' || !r.unit.pnu || r.unit.floor === null || !r.unit.dong) return;
      const k = `${r.unit.pnu}|${r.unit.complex_name}`;
      const arr = groups.get(k) ?? [];
      arr.push({ unit: r.unit, cells, line, file: path.basename(f) });
      groups.set(k, arr);
    });
  }
  const sorted = [...groups.values()].sort((a, b) => b.length - a.length);
  const large = sorted[0]!;
  const closest = (target: number, not: Cand[][]) =>
    sorted
      .filter((g) => !not.includes(g) && Math.max(...g.map((c) => c.unit.floor!)) >= 10)
      .sort((a, b) => Math.abs(a.length - target) - Math.abs(b.length - target))[0]!;
  const mid = closest(400, [large]);
  const small = closest(150, [large, mid]);
  const byFloor = (g: Cand[]) =>
    [...g].sort((a, b) => a.unit.floor! - b.unit.floor! || a.line - b.line);
  const pick = [
    byFloor(large).find((c) => c.unit.floor === 2) ?? byFloor(large)[0]!, // 대형 단지 저층
    byFloor(mid).at(-1)!, // 중형 단지 고층
    byFloor(small)[Math.floor(small.length / 2)]!, // 소형 단지 중간층
  ];
  const { cols: c } = resolveColumns(layout, null);
  const cell = (cand: Cand, i: number | undefined) =>
    i === undefined ? '' : (cand.cells[i] ?? '').trim();
  const entries: CheckEntry[] = pick.map((cand, i) => ({
    id: `check-${i + 1}`,
    file: cand.file,
    line: cand.line,
    road_address: (cand.cells[6] ?? '').trim(),
    jibun:
      `${(cand.cells[9] ?? '').trim()} ${Number(cell(cand, c.main_no))}${Number(cell(cand, c.sub_no)) ? `-${Number(cell(cand, c.sub_no))}` : ''}`.trim(),
    complex_name: cand.unit.complex_name,
    dong: cand.unit.dong,
    ho: cand.unit.ho,
    est_area_m2: Number(cell(cand, c.area_m2).replace(/,/g, '')),
    est_price_won: Number(cell(cand, c.price_won).replace(/,/g, '')),
    actual_area_m2: null,
    actual_price_won: null,
  }));
  fs.mkdirSync(path.dirname(CHECK_FILE), { recursive: true });
  fs.writeFileSync(CHECK_FILE, checkFileText(entries));
  console.log(`대조 양식 → ${relPath(CHECK_FILE)}`);
  const unit = (v: string, u: string) => (v.endsWith(u) ? v : `${v}${u}`);
  for (const e of entries)
    console.log(
      `  ${e.id}: ${e.complex_name} ${unit(e.dong, '동')} ${unit(e.ho, '호')} (${e.jibun}, ${e.road_address})`,
    );
}

async function check() {
  if (!fs.existsSync(CHECK_FILE)) {
    console.error(
      `${relPath(CHECK_FILE)}이 없어요. npm run confirm:official -- --make로 양식을 만드세요`,
    );
    process.exit(1);
  }
  const layout = readLayout();
  const parsed = CheckFileSchema.safeParse(YAML.parse(fs.readFileSync(CHECK_FILE, 'utf8')));
  if (!parsed.success) {
    throw new Error(
      `${relPath(CHECK_FILE)} 형식 오류: ${parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`,
    );
  }
  const entries = parsed.data.entries;
  const { cols } = resolveColumns(layout, null);
  if (cols.area_m2 === undefined || cols.price_won === undefined)
    throw new Error('레이아웃에 area_m2·price_won 열이 없어요');
  // 각 항목 줄의 열 값을 다시 읽는다
  const rows = new Map<string, string[]>();
  for (const file of new Set(entries.map((e) => e.file))) {
    const want = new Set(entries.filter((e) => e.file === file).map((e) => e.line));
    const full = path.join(EXTRACTED_DIR, file);
    if (!fs.existsSync(full)) continue;
    const max = Math.max(...want);
    await eachLine(full, layout, (cells, line) => {
      if (want.has(line)) rows.set(`${file}|${line}`, cells);
      return line < max;
    });
  }
  const out = compareCheck(
    entries,
    {
      area: cols.area_m2,
      price: cols.price_won,
      areaName: layout.fields.area_m2?.label ?? 'area_m2',
      priceName: layout.fields.price_won?.label ?? 'price_won',
    },
    (e) => rows.get(`${e.file}|${e.line}`) ?? null,
  );
  if (out.status === 'incomplete') {
    console.error(
      `아직 채우지 않은 항목: ${out.missing.join(', ')} (${relPath(CHECK_FILE)}의 actual_area_m2·actual_price_won)`,
    );
    process.exit(1);
  }
  if (out.status === 'mismatch') {
    console.error('대조 불일치 — 열 배치를 확정하지 않았어요:\n  ' + out.problems.join('\n  '));
    process.exit(1);
  }
  const text = fs.readFileSync(P.officialLayout, 'utf8');
  fs.writeFileSync(
    P.officialLayout,
    confirmLayoutText(
      text,
      `부동산공시가격알리미 직접 대조 ${entries.length}호(data-src/manual/official-apt-check.yaml)`,
      todayKst(),
    ),
  );
  console.log(
    `${entries.length}호 모두 일치 → ${relPath(P.officialLayout)} confirmed: true (manual_check)`,
  );
  console.log(
    '다음: npm run load:official && npm run build:estimates && npm run backtest:estimates -- --official=on',
  );
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  (process.argv.includes('--make') ? make(process.argv.includes('--force')) : check()).catch(
    (e: unknown) => {
      console.error(e instanceof Error ? e.message : String(e));
      process.exit(1);
    },
  );
}
