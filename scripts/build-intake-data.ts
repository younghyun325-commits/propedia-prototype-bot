/**
 * A02 `npm run build:intake-data` — 조건 프로필 원본 세 개(data-src/profile-bands.yaml·inference-rules.yaml·commute-hubs.yaml)를 검사해
 * 앱이 묶음으로 가져가는 src/data/intake/intakeData.json 한 파일로 만든다(질문·가져오기 화면이 네트워크 없이 쓰게 — 실행 중 fetch 없음).
 * 통근 목적지 좌표는 저장소의 역 자료(public/data/map/layers/stations.geojson, 지오코더 아님)에서 역 이름으로만 찾는다. 없으면 null.
 * 네트워크 없음·실행 시각 없음(같은 입력이면 같은 글). `-- --check`면 쓰지 않고 같은지만(tests/pivot/intake-data가 같은 검사).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { z } from 'zod';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const INTAKE_DATA_OUT = path.join(ROOT, 'src', 'data', 'intake', 'intakeData.json');
/** 돈 구간만 — store(첫 화면 묶음)의 저장 형식 정리가 쓴다. 통근·추론은 화면 묶음에만(intakeData.json) */
export const INTAKE_BANDS_OUT = path.join(ROOT, 'src', 'data', 'intake', 'intakeBands.json');

const Band = z.strictObject({ id: z.string().regex(/^[a-z]\d+$/), min: z.number().min(0), max: z.number().positive().nullable() });
const BandGroup = z.strictObject({ label: z.string().min(1), bands: z.array(Band).min(2) });
const BandsFile = z.strictObject({ cash: BandGroup, income: BandGroup, sell: BandGroup, open_top_width: z.number().positive() });
const Rule = z.looseObject({ id: z.string().regex(/^INF-\d{2}$/), when: z.string(), then: z.string(), sets: z.string() });
const RulesFile = z.strictObject({ rules: z.array(Rule).length(5) });
const Hub = z.strictObject({ id: z.string().regex(/^[a-z_]+$/), name: z.string().min(1), station: z.string().min(1), area: z.enum(['in_gu', 'out_gu']) });
const HubsFile = z.strictObject({ status: z.string(), confirmed_on: z.string().optional(), confirmed_by: z.string().optional(), hubs: z.array(Hub).min(5), minutes: z.array(z.number().int().positive()).min(1) });

type StationFc = { features: { properties: { name: string; aliases?: string[]; lon: number; lat: number } }[] };

/** 구간이 0부터 빈틈·겹침 없이 이어지고 마지막만 상한 없음 */
export function bandProblems(name: string, bands: z.infer<typeof Band>[]): string[] {
  const out: string[] = [];
  if (bands[0]!.min !== 0) out.push(`${name}: 첫 구간이 0에서 시작하지 않아요`);
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i]!;
    const last = i === bands.length - 1;
    if (last ? b.max !== null : b.max === null) out.push(`${name}: 상한 없음은 마지막 구간만`);
    if (b.max !== null && b.max <= b.min) out.push(`${name} ${b.id}: 상한이 하한보다 커야 해요`);
    if (!last && b.max !== bands[i + 1]!.min) out.push(`${name} ${b.id}: 다음 구간과 이어지지 않아요`);
  }
  if (new Set(bands.map((b) => b.id)).size !== bands.length) out.push(`${name}: 구간 id가 겹쳐요`);
  return out;
}

export function buildIntakeData(root = ROOT): { json: string; bandsJson: string; problems: string[]; missingCoords: string[] } {
  const read = (f: string) => YAML.parse(fs.readFileSync(path.join(root, 'data-src', f), 'utf8')) as unknown;
  const bands = BandsFile.parse(read('profile-bands.yaml'));
  const rules = RulesFile.parse(read('inference-rules.yaml'));
  const hubs = HubsFile.parse(read('commute-hubs.yaml'));
  const problems = [...bandProblems('cash', bands.cash.bands), ...bandProblems('income', bands.income.bands), ...bandProblems('sell', bands.sell.bands)];
  if (new Set(hubs.hubs.map((h) => h.id)).size !== hubs.hubs.length) problems.push('commute-hubs: id가 겹쳐요');
  const ids = rules.rules.map((r) => r.id);
  if (ids.join() !== 'INF-01,INF-02,INF-03,INF-04,INF-05') problems.push(`inference-rules: id가 INF-01~05 순서가 아니에요(${ids.join(',')})`);
  const fc = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'map', 'layers', 'stations.geojson'), 'utf8')) as StationFc;
  // A03 F-1: 저장소 역 자료(강남구 근처 31역)에 없으면 서울시 역사마스터 정보(OA-21232) 원본에서 고른 좌표(data-src/derived/commute-hub-coords.json, build:hub-coords)
  const hubCoordsFile = path.join(root, 'data-src', 'derived', 'commute-hub-coords.json');
  const fromMaster = fs.existsSync(hubCoordsFile)
    ? new Map((JSON.parse(fs.readFileSync(hubCoordsFile, 'utf8')) as { hubs: { id: string; lat: number | null; lon: number | null }[] }).hubs.map((h) => [h.id, h]))
    : new Map<string, { lat: number | null; lon: number | null }>();
  const missingCoords: string[] = [];
  const hubOut = hubs.hubs.map((h) => {
    const st = fc.features.find((f) => f.properties.name === h.station || (f.properties.aliases ?? []).includes(h.station));
    const m = fromMaster.get(h.id);
    const lon = st ? st.properties.lon : (m?.lon ?? null);
    const lat = st ? st.properties.lat : (m?.lat ?? null);
    if (lon === null || lat === null) missingCoords.push(h.name);
    return { ...h, lon, lat };
  });
  const out = {
    _note: 'npm run build:intake-data가 만든 파일(손으로 고치지 않음). 원본 data-src/inference-rules.yaml·commute-hubs.yaml',
    rules: rules.rules,
    hubs: { status: hubs.status, minutes: hubs.minutes, list: hubOut },
  };
  const bandsOut = { _note: 'npm run build:intake-data가 만든 파일(손으로 고치지 않음). 원본 data-src/profile-bands.yaml', ...bands };
  return { json: `${JSON.stringify(out, null, 2)}\n`, bandsJson: `${JSON.stringify(bandsOut, null, 2)}\n`, problems, missingCoords };
}

function main(): void {
  const check = process.argv.includes('--check');
  const r = buildIntakeData();
  if (r.problems.length) {
    for (const p of r.problems) console.error(`build:intake-data 실패: ${p}`);
    process.exit(1);
  }
  const read = (f: string) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null);
  const pairs: [string, string][] = [
    [INTAKE_DATA_OUT, r.json],
    [INTAKE_BANDS_OUT, r.bandsJson],
  ];
  if (check) {
    if (pairs.some(([f, j]) => read(f) !== j)) {
      console.error('build:intake-data: src/data/intake/의 생성 파일이 원본과 달라요. npm run build:intake-data를 돌려 주세요.');
      process.exit(1);
    }
    console.log('build:intake-data --check 통과');
    return;
  }
  fs.mkdirSync(path.dirname(INTAKE_DATA_OUT), { recursive: true });
  for (const [f, j] of pairs) if (read(f) !== j) fs.writeFileSync(f, j);
  console.log(`build:intake-data: ${path.relative(ROOT, INTAKE_DATA_OUT)} · 좌표 없는 통근 목적지 ${r.missingCoords.length}곳(${r.missingCoords.join('·') || '없음'})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
