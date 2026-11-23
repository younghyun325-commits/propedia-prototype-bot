/**
 * P44 평형 정보 자료(네트워크 없음): npm run build:areas → public/data/gangnam/complex-areas.json
 * 읽기만: data-src/derived/trades-matched.json·rents-matched.json(머리의 해제 건수는 trades.json·rents.json),
 *         data-src/raw/kapt/basis/<kaptCode>.json, public/data/gangnam/complexes.json·complex-units.json.
 * 계산은 src/engine/areaInfo.ts(순수). C-3 맞춰 볼 숫자가 하나라도 다르면 쓰지 않고 exit 1.
 * 실행 시각을 넣지 않는다 — 같은 입력이면 같은 바이트(두 번 돌려 sha256이 같다).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { ROOT } from './lib/env';
import { P, derivedFile, readJson, relPath, writeJsonAtomic } from './gangnam/common';
import { areaStatsTable, buildComplexAreas, checkComplexAreas, kaptCheck, type AreaTradeIn, type KaptBasisIn } from '../src/engine/areaInfo';
import { ComplexAreasFileSchema } from '../src/data/complexAreas';

export const COMPLEX_AREAS = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-areas.json');
/** gzip -9 상한(P44 C-2) */
export const COMPLEX_AREAS_GZIP_MAX = 40_000;

interface Src {
  title: string;
  url: string;
  fetched_at: string;
}
interface MatchedFile {
  sources: Src[];
  period: { from: string; to: string };
  records: AreaTradeIn[];
}
interface ComplexRow {
  complex_id: string;
  source: string;
  kapt_code: string | null;
  households: number | null;
  trade_count_36m: number;
  area_bands: string[];
  name?: string;
}
interface ComplexesFileIn {
  sources: Src[];
  period: { from: string; to: string };
  complexes: ComplexRow[];
}

function need(file: string): void {
  if (!fs.existsSync(file)) {
    console.error(`build:areas: ${relPath(file)}가 없어요. 이 명령은 자료를 받지 않아요(fetch:* 는 따로).`);
    process.exit(1);
  }
}

function main() {
  const salesFile = derivedFile('trades-matched.json');
  const rentsFile = derivedFile('rents-matched.json');
  const complexesFile = path.join(P.public, 'complexes.json');
  const unitsFile = path.join(P.public, 'complex-units.json');
  for (const f of [salesFile, rentsFile, complexesFile, unitsFile]) need(f);

  const sales = readJson<MatchedFile>(salesFile);
  const rents = readJson<MatchedFile>(rentsFile);
  const cx = readJson<ComplexesFileIn>(complexesFile);
  const units = readJson<{ register: { status: string; reason?: string | null } }>(unitsFile);
  // 수집 단계에서 이미 뺀 해제 건수(원자료 머리, 없으면 0)
  const headOf = (name: string) => {
    const f = derivedFile(name);
    if (!fs.existsSync(f)) return 0;
    const n = (readJson<{ cancelled_excluded?: number }>(f).cancelled_excluded ?? 0) as number;
    return n;
  };

  const kapt = new Map<string, KaptBasisIn>();
  let kaptMissing = 0;
  for (const c of cx.complexes) {
    if (c.source !== 'kapt' || !c.kapt_code) continue;
    const f = path.join(P.rawKapt, 'basis', `${c.kapt_code}.json`);
    if (!fs.existsSync(f)) {
      kaptMissing += 1;
      continue;
    }
    const item = readJson<{ response?: { body?: { item?: KaptBasisIn } } }>(f).response?.body?.item;
    if (item) kapt.set(c.complex_id, item);
    else kaptMissing += 1;
  }

  const kaptSource = cx.sources.find((s) => s.title.includes('공동주택 기본 정보'));
  const sources = [...sales.sources, ...rents.sources, ...(kaptSource ? [kaptSource] : [])];
  const supplyAvailable = units.register.status === 'available';
  const file = buildComplexAreas({
    complexIds: cx.complexes.map((c) => c.complex_id),
    period: cx.period,
    sales: sales.records,
    rents: rents.records,
    kapt,
    sources,
    supply: { status: supplyAvailable ? 'available' : 'unavailable', reason: supplyAvailable ? null : (units.register.reason ?? null) },
    cancelledBefore: { sale: headOf('trades.json'), rent: headOf('rents.json') },
  });

  const parsed = ComplexAreasFileSchema.safeParse(file);
  if (!parsed.success) {
    console.error('build:areas: 형식 검사 실패', parsed.error.issues.slice(0, 5));
    process.exit(1);
  }
  const problems = checkComplexAreas(file, cx.complexes);
  const t = areaStatsTable(file, cx.complexes);
  const body = JSON.stringify(file) + '\n';
  const gz = zlib.gzipSync(Buffer.from(body), { level: 9 }).length;

  console.log('build:areas 결과');
  console.log('| 항목 | 값 |\n|---|---:|');
  console.log(`| 단지(complexes.json) | ${t.complexes} |`);
  console.log(`| 거래된 면적 있음 | ${t.withAreas} |`);
  console.log(`| K-apt 세대 구성 있음 | ${t.withKapt} |`);
  console.log(`| 둘 다 | ${t.both} |`);
  console.log(`| 둘 다 없음(파일에 없음) | ${t.neither} |`);
  console.log(`| 줄 수 | ${t.rows} |`);
  console.log(`| 단지당 줄 수 중앙값 · 최대 | ${t.rowsMedian} · ${t.rowsMax} |`);
  console.log(`| K-apt 합 불일치 · 네 칸 모두 0 | ${t.sumMismatch} · ${t.allZero} |`);
  console.log(`| K-apt 캐시 없음 | ${kaptMissing} |`);
  console.log(`| 해제 제외(매매 · 전월세) | ${file.stats.cancelled_excluded.sale} · ${file.stats.cancelled_excluded.rent} |`);
  console.log(`| 크기 원본 · gzip -9 | ${(Buffer.byteLength(body) / 1000).toFixed(1)}KB · ${(gz / 1000).toFixed(1)}KB |`);
  const kc = file.stats.kapt_check;
  console.log(`| K-apt 맞춰 보기 match · mismatch · unchecked · empty (D104) | ${kc.match} · ${kc.mismatch} · ${kc.unchecked} · ${kc.empty} |`);
  const names = new Map(cx.complexes.map((c) => [c.complex_id, c.name ?? c.complex_id]));
  const mism = Object.entries(file.complexes).filter(([, e]) => e.kapt?.check === 'mismatch');
  if (mism.length) {
    console.log('\nK-apt 세대 구성이 거래된 전용면적과 맞지 않는 단지(D104, 값은 그대로)');
    console.log('| 단지 | 세대수 | 60 이하 · 60~85 · 85~135 · 135 초과 | 거래된 전용면적(㎡) | 까닭 · 칸 |\n|---|---:|---|---|---|');
    for (const [id, e] of mism) {
      const k = e.kapt!;
      const r = kaptCheck(k, e.areas);
      const traded = e.areas.filter((a) => a.sale + a.rent > 0).map((a) => a.m2).join(' · ');
      console.log(`| ${names.get(id)} \`${id}\` | ${k.households} | ${k.le60} · ${k.le85} · ${k.le135} · ${k.gt135} | ${traded} | ${k.reason} · ${r.buckets.join(',')} |`);
    }
  }

  if (problems.length) {
    console.error(`\n맞춰 볼 숫자가 달라 쓰지 않았어요(${problems.length}건):`);
    for (const p of problems.slice(0, 30)) console.error(`- ${p}`);
    process.exit(1);
  }
  if (gz > COMPLEX_AREAS_GZIP_MAX) {
    console.error(`\ngzip -9 ${gz}B > ${COMPLEX_AREAS_GZIP_MAX}B — 쓰지 않았어요(칸을 빼지 말고 보고).`);
    process.exit(1);
  }
  writeJsonAtomic([{ file: COMPLEX_AREAS, data: file }]);
  const sha = crypto.createHash('sha256').update(fs.readFileSync(COMPLEX_AREAS)).digest('hex');
  console.log(`\n${relPath(COMPLEX_AREAS)} sha256 ${sha}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
