/**
 * P34 B-1 건축물대장을 받을 단지와 PNU(fetch:register·build:register가 같이 쓴다).
 * 아파트: complexes.json 대표 PNU(사람 결정 complex-pnu-overrides 반영) + complex-index.json의 단지 PNU 목록.
 * 오피스텔: officetels-complexes.json 대표 PNU. 같은 PNU는 받을 때 한 번만(fetchRegister가 겹침을 뺀다).
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../lib/env';
import { derivedFile } from '../gangnam/common';

export interface RegisterTarget {
  complexId: string;
  assetType: 'apartment' | 'officetel';
  name: string;
  bjd: string;
  pnus: string[];
  /** 공동주택 단지 정보 사용승인일(대조·대체용) */
  kaptApprovedOn: string | null;
  /** 실거래 신고 건축연도(대체용) */
  buildYear: number | null;
}

const PUB = path.join(ROOT, 'public', 'data', 'gangnam');
const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8')) as T;
const ok = (p: unknown): p is string => typeof p === 'string' && /^\d{19}$/.test(p);

interface ComplexesJson {
  complexes: { complex_id: string; name: string; bjd_code: string; pnu: string | null; approved_on: string | null; build_year: number | null }[];
}
interface IndexJson {
  complexes: { complex_id: string; pnus?: string[] }[];
}
interface OfficetelsJson {
  complexes: { officetel_id: string; name: string; bjd_code: string; pnu: string | null; build_year: number | null }[];
}
interface OverridesJson {
  overrides: { complex_id: string; pnu?: string }[];
}

/** 순수: 세 파일 내용 → 대상 목록 */
export function buildTargets(c: ComplexesJson, idx: IndexJson | null, o: OfficetelsJson | null, ov: OverridesJson | null): RegisterTarget[] {
  const extra = new Map((idx?.complexes ?? []).map((x) => [x.complex_id, (x.pnus ?? []).filter(ok)]));
  const forced = new Map((ov?.overrides ?? []).filter((x) => ok(x.pnu)).map((x) => [x.complex_id, x.pnu!]));
  const out: RegisterTarget[] = [];
  for (const a of c.complexes) {
    const main = forced.get(a.complex_id) ?? a.pnu;
    const pnus = [...new Set([main, ...(extra.get(a.complex_id) ?? [])].filter(ok))];
    out.push({
      complexId: a.complex_id,
      assetType: 'apartment',
      name: a.name,
      bjd: a.bjd_code,
      pnus,
      kaptApprovedOn: a.approved_on ?? null,
      buildYear: a.build_year ?? null,
    });
  }
  for (const x of o?.complexes ?? [])
    out.push({
      complexId: x.officetel_id,
      assetType: 'officetel',
      name: x.name,
      bjd: x.bjd_code,
      pnus: ok(x.pnu) ? [x.pnu] : [],
      kaptApprovedOn: null,
      buildYear: x.build_year ?? null,
    });
  return out;
}

export function readTargets(): RegisterTarget[] {
  const ex = (f: string) => (fs.existsSync(f) ? f : null);
  const idx = ex(derivedFile('complex-index.json'));
  const ofi = ex(path.join(PUB, 'officetels-complexes.json'));
  const ov = ex(path.join(PUB, 'complex-pnu-overrides.json'));
  return buildTargets(
    readJson<ComplexesJson>(path.join(PUB, 'complexes.json')),
    idx ? readJson<IndexJson>(idx) : null,
    ofi ? readJson<OfficetelsJson>(ofi) : null,
    ov ? readJson<OverridesJson>(ov) : null,
  );
}

export const allPnus = (t: readonly RegisterTarget[]): string[] => [...new Set(t.flatMap((x) => x.pnus))].sort();
