/**
 * A03 B-2 `npm run build:complex-master` → public/data/gangnam/complex-master.json(단지 마스터, D284 — 기존 complexes.json은 그대로).
 * `-- --check`면 쓰지 않고 지금 파일과 같은지만 본다(verify check:complexes).
 *
 * 네트워크 없음. 입력은 배포 자료(public/data — MCP와 같은 읽기) + data-src/derived(kapt-detail·complex-index·trades-matched) + 예외 두 파일.
 * 실행 시각을 넣지 않는다(같은 입력이면 같은 파일). 이전 빌드와 id가 달라지면 실패(B-4).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/env';
import { buildComplexFacts, dataAsOf, builtAtOf, type FactInputs } from '../../src/engine/facts/build';
import { pickAreaSources, type FootprintFileLite, type ParcelFileLite } from '../../src/lib/areaSource';
import type { ComplexMasterFile, MasterRow } from '../../src/data/complexMaster';
import type { ComplexIdAliasesFile } from '../../src/domain/complexId';
import { readFactInputs } from './inputs';
import { applyIdStability, masterRowOf, type MasterSeed } from './masterCore';
import { mergeOverrides, readMasterOverrides, readPnuOverrides } from './overrides';

export const MASTER_OUT = (root: string) => path.join(root, 'public', 'data', 'gangnam', 'complex-master.json');
export const ALIASES_FILE = (root: string) => path.join(root, 'public', 'data', 'gangnam', 'complex-id-aliases.json');
/** gzip 상한(지시 B-2) */
export const MASTER_GZIP_MAX = 200 * 1024;

interface IndexRow {
  complex_id: string;
  pnus: string[];
  apt_seqs: string[];
}

/** 기존 파일에서 단지마다 마스터 재료 모으기 */
export function seedsOf(root: string, inputs: FactInputs): MasterSeed[] {
  const read = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')) as T;
  const index = new Map(read<{ complexes: IndexRow[] }>('data-src/derived/complex-index.json').complexes.map((c) => [c.complex_id, c]));
  const tradeNames = new Map<string, Set<string>>();
  for (const r of read<{ records: { complex_id?: string | null; apt_name: string }[] }>('data-src/derived/trades-matched.json').records) {
    if (!r.complex_id) continue;
    const s = tradeNames.get(r.complex_id) ?? new Set<string>();
    s.add(r.apt_name);
    tradeNames.set(r.complex_id, s);
  }
  const pub = (f: string) => path.join(root, 'public', 'data', 'gangnam', f);
  const parcels = JSON.parse(fs.readFileSync(pub('complex-parcels.json'), 'utf8')) as ParcelFileLite & { features: { properties: { id: string; pnus?: string[] } }[] };
  const footprints = JSON.parse(fs.readFileSync(pub('complex-footprints.json'), 'utf8')) as FootprintFileLite;
  const areaPick = pickAreaSources(parcels, footprints);
  // 필지 PNU는 P50 D148 검사를 통과한(ok) 단지만 — shared·outside_buildings·too_large는 다른 단지 필지가 섞일 수 있어 넣지 않는다
  const parcelPnus = new Map(parcels.features.filter((f) => f.properties.check === 'ok').map((f) => [f.properties.id, f.properties.pnus ?? []]));
  const seeds: MasterSeed[] = [];
  for (const c of inputs.complexes.complexes) {
    const ix = index.get(c.complex_id);
    seeds.push({
      cx_id: c.complex_id,
      type: 'apt',
      name: c.name,
      aliases: [...(tradeNames.get(c.complex_id) ?? [])],
      bjd_code: c.bjd_code,
      dong_name: c.dong_name,
      pnu: c.pnu,
      pnus: [...(ix?.pnus ?? []), ...(parcelPnus.get(c.complex_id) ?? [])],
      kapt_code: c.kapt_code,
      apt_seqs: c.apt_seqs,
      area_source: areaPick.get(c.complex_id)?.source ?? null,
    });
  }
  for (const o of inputs.officetels?.complexes ?? []) {
    seeds.push({
      cx_id: o.officetel_id,
      type: 'officetel',
      name: o.name,
      aliases: o.name_variants,
      bjd_code: o.bjd_code,
      dong_name: o.dong_name,
      pnu: o.pnu ?? null,
      pnus: parcelPnus.get(o.officetel_id) ?? [],
      kapt_code: null,
      apt_seqs: [],
      area_source: areaPick.get(o.officetel_id)?.source ?? null,
    });
  }
  return seeds;
}

export interface MasterBuild {
  file: ComplexMasterFile;
  text: string;
  gzip: number;
  problems: string[];
  retired: string[];
}

export function buildMaster(root: string, inputs: FactInputs): MasterBuild {
  const problems: string[] = [];
  const { byId, conflicts } = mergeOverrides(readMasterOverrides(root), readPnuOverrides(root));
  problems.push(...conflicts);
  const seeds = seedsOf(root, inputs);
  const seen = new Set<string>();
  const rows: MasterRow[] = [];
  for (const s of seeds) {
    if (seen.has(s.cx_id)) problems.push(`${s.cx_id}: 단지 id가 겹쳐요`);
    seen.add(s.cx_id);
    const facts = buildComplexFacts(s.cx_id, inputs);
    if (!facts) {
      problems.push(`${s.cx_id}: 사실 묶음을 만들지 못했어요(주소용 id를 만들 수 없음)`);
      continue;
    }
    rows.push(masterRowOf(s, facts, byId.get(s.cx_id)));
  }
  for (const id of byId.keys()) if (!seen.has(id)) problems.push(`${id}: 예외 파일에 적힌 단지가 마스터에 없어요`);
  const prevFile = MASTER_OUT(root);
  const prev = fs.existsSync(prevFile) ? (JSON.parse(fs.readFileSync(prevFile, 'utf8')) as ComplexMasterFile) : null;
  const aliases = (JSON.parse(fs.readFileSync(ALIASES_FILE(root), 'utf8')) as ComplexIdAliasesFile).aliases;
  const st = applyIdStability(prev, rows, aliases);
  problems.push(...st.changed);
  const asOf = dataAsOf(inputs);
  const live = st.rows.filter((r) => !r.retired);
  const file: ComplexMasterFile = {
    version: 1,
    note: 'npm run build:complex-master가 만든 파일(손으로 고치지 않음). 요약 칸은 사실 묶음(src/engine/facts) 값 그대로. 단지 id는 바꾸지 않는다(D282).',
    built_at: builtAtOf(asOf),
    data_as_of: asOf,
    counts: { apt: live.filter((r) => r.type === 'apt').length, officetel: live.filter((r) => r.type === 'officetel').length, retired: st.rows.length - live.length },
    est_grade_cap: { officetel: inputs.officetelEstimates?.grade_cap ?? null },
    complexes: st.rows,
  };
  const text = `${JSON.stringify(file)}\n`;
  const gzip = zlib.gzipSync(text, { level: 9 }).length;
  if (gzip > MASTER_GZIP_MAX) problems.push(`complex-master.json gzip ${(gzip / 1024).toFixed(1)}KB > 상한 200KB`);
  return { file, text, gzip, problems, retired: st.retired };
}

async function main(): Promise<void> {
  const check = process.argv.includes('--check');
  const { inputs } = await readFactInputs(ROOT);
  const r = buildMaster(ROOT, inputs);
  if (r.problems.length) {
    for (const p of r.problems) console.error(`build:complex-master 실패: ${p}`);
    process.exit(1);
  }
  const out = MASTER_OUT(ROOT);
  if (check) {
    const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null;
    if (cur !== r.text) {
      console.error('build:complex-master --check: complex-master.json이 입력과 달라요. npm run build:complex-master를 돌려 주세요.');
      process.exit(1);
    }
    console.log('build:complex-master --check 통과');
    return;
  }
  fs.writeFileSync(out, r.text);
  const c = r.file.counts;
  console.log(
    `build:complex-master: 아파트 ${c.apt} · 오피스텔 ${c.officetel} · 사라짐 ${c.retired} · ${(Buffer.byteLength(r.text) / 1024).toFixed(1)}KB · gzip ${(r.gzip / 1024).toFixed(1)}KB`,
  );
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  main().catch((e) => {
    console.error(`build:complex-master 실패: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  });
}
