/**
 * 공동주택 공시가격 파일 적재(강남구)
 *   npm run load:official                 data-src/manual/official-apt/의 파일을 읽어 강남구(11680)만 남긴다
 *   npm run load:official -- --preview    레이아웃 확인 전에도 계산만 해서 숫자를 출력한다(파일은 쓰지 않는다)
 *   npm run load:official -- --probe      브이월드 공동주택가격속성조회 API를 1개 단지로 시험(P5에서 INCORRECT_KEY)
 *
 * - 열 배치는 data-src/official-apt-layout.yaml. confirmed: false면 결과를 쓰지 않고 상태만 남긴다.
 * - 압축(.zip) 안에서 file_pattern에 맞고 시군구가 11680인 파일만 data-src/manual/official-apt/extracted/에 푼다.
 * - 한 줄씩 읽는다(스트리밍, iconv-lite). 1,500만 행 전국 파일도 메모리에 한 번에 올리지 않는다.
 * 결과: data-src/derived/official-apt-{base_year}.json(호별, gitignore), official-apt-summary.json(요약, 커밋),
 *       official-apt-state.json(상태), data-src/review/official-unlinked.csv(단지에 붙지 않은 행, 단지별)
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';
import iconv from 'iconv-lite';
import { unzipSync } from 'fflate';
import YAML from 'yaml';
import { getSecret } from './lib/env';
import { fetchJson } from './lib/http';
import {
  OfficialLayoutSchema,
  layoutProblems,
  makeLinker,
  parseRow,
  resolveColumns,
  splitLine,
  summarizeByBand,
  summarizeByBucket,
  type OfficialBandRow,
  type OfficialBucketRow,
  type OfficialLayout,
  type OfficialUnit,
} from './gangnam/official';
import {
  LAWD_CD,
  P,
  derivedFile,
  readJsonIfExists,
  readNameRules,
  relPath,
  writeJsonAtomic,
  writeTextAtomic,
  type DerivedHeader,
} from './gangnam/common';
import type { ComplexIndexFile } from './match-complexes';
import type { ComplexesKaptFile } from './fetch-complexes';
import { toCsv } from './match-complexes';

export const OFFICIAL_SUMMARY = derivedFile('official-apt-summary.json');
export const OFFICIAL_LAYOUT_STATE = derivedFile('official-apt-state.json');
export const officialUnitsFile = (year: number) => derivedFile(`official-apt-${year}.json`);
export const OFFICIAL_UNLINKED_CSV = path.join(P.review, 'official-unlinked.csv');
export const EXTRACTED_DIR = path.join(P.officialApt, 'extracted');
const PRICE_API = 'https://api.vworld.kr/ned/data/getApartHousingPriceAttr';

export interface OfficialStats {
  rows_read: number;
  rows_gangnam: number;
  invalid: number;
  units_total: number;
  units_linked: number;
  units_no_pnu: number;
  complexes_linked: number;
  complexes_total: number;
  seconds: number;
}

export interface OfficialSummaryFile extends DerivedHeader {
  base_year: number;
  files: string[];
  layout_checked_source: string | null;
  stats: OfficialStats;
  by_bucket: OfficialBucketRow[];
  by_band: OfficialBandRow[];
}

export function readLayout(file = P.officialLayout): OfficialLayout {
  const raw = YAML.parse(fs.readFileSync(file, 'utf8')) as unknown;
  const r = OfficialLayoutSchema.safeParse(raw);
  if (!r.success) {
    throw new Error(
      `${relPath(file)} 형식 오류: ${r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`,
    );
  }
  const probs = layoutProblems(r.data);
  if (r.data.confirmed && !r.data.checked_source) {
    probs.push('confirmed: true면 checked_source(확인한 레이아웃 자료)를 적어야 합니다');
  }
  if (probs.length) throw new Error(`${relPath(file)}: ${probs.join('; ')}`);
  return r.data;
}

/** 파일 이름이 레이아웃 패턴에 맞고 (시군구 그룹이 있으면) 11680인지 */
export function wantedFile(name: string, layout: OfficialLayout): boolean {
  const m = new RegExp(layout.file_pattern).exec(path.basename(name));
  if (!m) return false;
  return m[2] === undefined || m[2] === LAWD_CD;
}

/** 압축에서 필요한 파일만 풀고, 읽을 파일 목록을 돌려준다 */
export function prepareInputs(layout: OfficialLayout, dir = P.officialApt): string[] {
  if (!fs.existsSync(dir)) return [];
  fs.mkdirSync(EXTRACTED_DIR, { recursive: true });
  for (const z of fs.readdirSync(dir).filter((f) => /\.zip$/i.test(f))) {
    const files = unzipSync(fs.readFileSync(path.join(dir, z)), {
      filter: (f) => wantedFile(f.name, layout),
    });
    for (const [name, data] of Object.entries(files)) {
      const out = path.join(EXTRACTED_DIR, path.basename(name));
      if (!fs.existsSync(out) || fs.statSync(out).size !== data.length) fs.writeFileSync(out, data);
    }
  }
  return fs
    .readdirSync(EXTRACTED_DIR)
    .filter((f) => wantedFile(f, layout))
    .sort()
    .map((f) => path.join(EXTRACTED_DIR, f));
}

/**
 * 파일 하나를 한 줄씩 읽는다. onUnit은 강남구 행마다 불린다.
 * progressEvery줄마다 진행 상황을 알린다.
 */
export async function streamOfficialFile(
  file: string,
  layout: OfficialLayout,
  onUnit: (u: OfficialUnit) => void,
  opts: { progressEvery?: number; onProgress?: (rows: number, kept: number) => void } = {},
): Promise<{ rows: number; kept: number; invalid: number; invalidSamples: string[] }> {
  const input = fs.createReadStream(file).pipe(iconv.decodeStream(layout.encoding));
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  let cols: ReturnType<typeof resolveColumns>['cols'] | null = layout.header
    ? null
    : resolveColumns(layout, null).cols;
  let rows = 0;
  let kept = 0;
  let invalid = 0;
  const invalidSamples: string[] = [];
  for await (const line of rl) {
    if (!line.trim()) continue;
    const cells = splitLine(line, layout.delimiter);
    if (!cols) {
      const r = resolveColumns(layout, cells);
      if (r.missing.length)
        throw new Error(`${relPath(file)}: 열을 찾지 못함 ${r.missing.join(', ')}`);
      cols = r.cols;
      continue;
    }
    rows++;
    const r = parseRow(cells, cols, layout);
    if (r.kind === 'unit') {
      kept++;
      onUnit(r.unit);
    } else if (r.kind === 'invalid') {
      invalid++;
      if (invalidSamples.length < 5) invalidSamples.push(`${rows}행: ${r.reason}`);
    }
    if (opts.progressEvery && rows % opts.progressEvery === 0) opts.onProgress?.(rows, kept);
  }
  return { rows, kept, invalid, invalidSamples };
}

async function probe() {
  const key = getSecret('VWORLD_API_KEY');
  if (!key) {
    console.error('VWORLD_API_KEY가 없어요');
    process.exit(1);
  }
  const kapt = readJsonIfExists<ComplexesKaptFile>(derivedFile('complexes-kapt.json'));
  const pnu = kapt?.complexes.find((c) => c.pnu)?.pnu ?? '1168010100107950041';
  const url = `${PRICE_API}?key=${encodeURIComponent(key)}&pnu=${pnu}&stdrYear=2026&format=json&numOfRows=100&pageNo=1`;
  const json = (await fetchJson(url, {
    label: '공동주택가격속성조회 시험',
    secrets: [key],
  })) as Record<string, unknown>;
  const body = (json.apartHousingPrices ?? json) as Record<string, unknown>;
  console.log(
    `시험 PNU ${pnu}: resultCode ${String(body.resultCode ?? '?')} ${String(body.resultMsg ?? '')}`,
  );
}

async function main() {
  if (process.argv.includes('--probe')) return probe();
  const preview = process.argv.includes('--preview');
  const t0 = Date.now();
  const layout = readLayout();
  const files = prepareInputs(layout);
  if (!files.length) {
    console.warn(
      `공시가격: ${relPath(P.officialApt)}/에 레이아웃 패턴(${layout.file_pattern})에 맞는 강남구 파일이 없어 건너뜁니다`,
    );
    return;
  }
  if (!layout.confirmed && !preview) {
    const note =
      '열 배치가 레이아웃 자료로 확인되지 않음(data-src/official-apt-layout.yaml confirmed: false)';
    writeJsonAtomic([
      {
        file: OFFICIAL_LAYOUT_STATE,
        data: {
          generated_at: new Date().toISOString(),
          status: 'layout_unconfirmed',
          note,
          files: files.map((f) => path.basename(f)),
        },
        pretty: true,
      },
    ]);
    console.warn(
      `공시가격: ${note}. 결과를 쓰지 않았어요. 확인을 돕는 숫자는 npm run load:official -- --preview`,
    );
    return;
  }

  const index = readJsonIfExists<ComplexIndexFile>(derivedFile('complex-index.json'));
  if (!index) throw new Error('complex-index.json이 없어요. match:complexes를 먼저 실행하세요');
  const link = makeLinker(
    index.complexes.map((c) => ({ complex_id: c.complex_id, name: c.name, pnus: c.pnus })),
    readNameRules(),
  );
  const units: (OfficialUnit & { complex_id: string | null; link: string })[] = [];
  let rowsRead = 0;
  let invalid = 0;
  for (const f of files) {
    const r = await streamOfficialFile(
      f,
      layout,
      (u) => {
        const l = link(u);
        units.push({ ...u, complex_id: l.complex_id, link: 'method' in l ? l.method : l.reason });
      },
      {
        progressEvery: 1_000_000,
        onProgress: (rows, kept) =>
          console.log(
            `  ${path.basename(f)}: ${rows.toLocaleString()}행, 강남 ${kept.toLocaleString()}행, ${((Date.now() - t0) / 1000).toFixed(0)}초`,
          ),
      },
    );
    rowsRead += r.rows;
    invalid += r.invalid;
    console.log(
      `${path.basename(f)}: ${r.rows.toLocaleString()}행 읽음 → 강남구 ${r.kept.toLocaleString()}행 남음 (값 오류 ${r.invalid}${r.invalidSamples.length ? `: ${r.invalidSamples.join(', ')}` : ''})`,
    );
  }
  const years = new Map<number, number>();
  for (const u of units) years.set(u.base_year, (years.get(u.base_year) ?? 0) + 1);
  if (years.size !== 1) {
    throw new Error(
      `기준연도가 하나가 아니에요: ${[...years].map(([y, n]) => `${y} ${n}행`).join(', ')}`,
    );
  }
  const baseYear = [...years.keys()][0]!;
  const linked = units.filter((u) => u.complex_id);
  const complexesLinked = new Set(linked.map((u) => u.complex_id)).size;
  const seconds = Math.round((Date.now() - t0) / 100) / 10;
  const stats: OfficialStats = {
    rows_read: rowsRead,
    rows_gangnam: units.length + invalid,
    invalid,
    units_total: units.length,
    units_linked: linked.length,
    units_no_pnu: units.filter((u) => !u.pnu).length,
    complexes_linked: complexesLinked,
    complexes_total: index.complexes.length,
    seconds,
  };
  // 단지에 붙지 않은 행: PNU·단지명별로 묶기
  const unlinked = new Map<string, { u: OfficialUnit; reason: string; n: number }>();
  for (const u of units) {
    if (u.complex_id) continue;
    const k = `${u.pnu ?? u.bjd_code}|${u.complex_name}`;
    const e = unlinked.get(k) ?? { u, reason: u.link, n: 0 };
    e.n++;
    unlinked.set(k, e);
  }
  const unlinkedRows = [...unlinked.values()].sort((a, b) => b.n - a.n);
  const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : '—');
  console.log(
    `${preview ? '[가안: 레이아웃 미확인] ' : ''}${baseYear}.1.1 기준 ${units.length.toLocaleString()}호, 단지 연결 ${linked.length.toLocaleString()}호(${pct(linked.length, units.length)}), PNU 없음 ${stats.units_no_pnu.toLocaleString()}호`,
  );
  console.log(
    `단지 기준: 공시가격이 붙은 단지 ${complexesLinked}/${index.complexes.length}(${pct(complexesLinked, index.complexes.length)}), ${seconds}초`,
  );
  console.log('미연결 상위 10개(호 수 순):');
  for (const e of unlinkedRows.slice(0, 10)) {
    console.log(
      `  ${e.u.pnu ?? `(PNU 없음 ${e.u.bjd_code})`} ${e.u.complex_name} ${e.n}호 — ${e.reason}`,
    );
  }
  if (preview) {
    console.log(
      '미리보기라 파일을 쓰지 않았어요. 레이아웃을 확인한 뒤 confirmed: true로 바꾸고 다시 실행하세요',
    );
    return;
  }

  const now = new Date().toISOString();
  const sources = [
    {
      title: layout.checked_source ?? '공동주택가격(수동 내려받기 파일)',
      url: /^https?:\/\//.test(layout.checked_source ?? '')
        ? layout.checked_source!
        : 'https://www.data.go.kr/data/3073746/fileData.do',
      fetched_at: now,
    },
  ];
  const fileNames = files.map((f) => path.basename(f));
  writeJsonAtomic(
    [
      {
        file: officialUnitsFile(baseYear),
        data: {
          generated_at: now,
          sources,
          base_year: baseYear,
          files: fileNames,
          units: units.map((u) => {
            const { link, ...rest } = u;
            void link;
            return rest;
          }),
        },
      },
      {
        file: OFFICIAL_SUMMARY,
        data: {
          generated_at: now,
          sources,
          base_year: baseYear,
          files: fileNames,
          layout_checked_source: layout.checked_source,
          stats,
          by_bucket: summarizeByBucket(linked),
          by_band: summarizeByBand(linked),
        } satisfies OfficialSummaryFile,
      },
      {
        file: OFFICIAL_LAYOUT_STATE,
        data: {
          generated_at: now,
          status: 'collected',
          note: `${baseYear}.1.1 기준`,
          files: fileNames,
        },
        pretty: true,
      },
    ],
    (parsed) => {
      const s = parsed.get(OFFICIAL_SUMMARY) as OfficialSummaryFile;
      return s.by_bucket.every((r) => r.median_price_man > 0)
        ? []
        : ['공시가격 중앙값이 0 이하인 행'];
    },
  );
  writeTextAtomic(
    OFFICIAL_UNLINKED_CSV,
    toCsv([
      ['pnu', 'bjd_code', 'complex_name', 'units', 'reason'],
      ...unlinkedRows.map((e) => [e.u.pnu ?? '', e.u.bjd_code, e.u.complex_name, e.n, e.reason]),
    ]),
  );
  console.log(
    `→ ${relPath(OFFICIAL_SUMMARY)}, ${relPath(officialUnitsFile(baseYear))}, ${relPath(OFFICIAL_UNLINKED_CSV)}`,
  );
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
