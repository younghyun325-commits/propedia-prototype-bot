/**
 * P9 A-1 전세가율 진단(압구정동 30평대, 비교군 도곡동·세곡동)
 *   npm run diag:jeonse            (-- --band=30 --dong=압구정동,도곡동,세곡동)
 *
 * 화면용 결과물(estimates·rent-compare·gosi·complexes)과 파생 원자료(rents-matched)를 읽어
 * 단지별 표·전세 거래 샘플·판정 1~5를 출력한다. 파일을 쓰지 않는다(읽기 전용).
 * 판정은 순수 함수(diagnoseDong)로 두고 테스트한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { areaBand, type AreaBand } from '../../src/engine/areaBand';
import { median } from '../../src/engine/stats';

const ROOT = process.cwd();
const read = <T>(...p: string[]) => JSON.parse(fs.readFileSync(path.join(ROOT, ...p), 'utf8')) as T;

export interface DiagRent {
  complex_id: string | null;
  area_m2: number;
  floor: number;
  deposit_man: number;
  monthly_man: number;
  contract_date: string;
  contract_kind?: string | null;
}
export interface DiagEstimate {
  complex_id: string;
  area_band: AreaBand;
  mid_man: number | null;
  grade: string | null;
  n_comps: number;
  comps: { area_m2: number; floor: number; contract_date: string }[];
}
export interface DiagRentRow {
  complex_id: string;
  area_band: AreaBand;
  jeonse_median_man: number | null;
  jeonse_n: number;
}
export interface DiagComplex {
  complex_id: string;
  name: string;
  build_year: number | null;
}

export interface ComplexDiag {
  complex_id: string;
  name: string;
  build_year: number | null;
  mid_man: number | null;
  grade: string | null;
  sale_n: number;
  sale_area_med: number | null;
  sale_floors: string;
  jeonse_median_man: number | null;
  jeonse_n: number;
  jeonse_recomputed: number | null;
  jeonse_area_med: number | null;
  jeonse_floors: string;
  jeonse_min: number | null;
  jeonse_max: number | null;
  renewal_n: number;
  ratio: number | null;
}

export interface DongDiag {
  rows: ComplexDiag[];
  sample: (DiagRent & { name: string })[];
  checks: {
    /** 1. rent-compare 전세 중앙값이 complex_id × area_band로 다시 묶어 계산한 값과 같은가 */
    same_key: boolean;
    /** 2. 전세가율을 낸 단지마다 전세·매매 전용면적 중앙값 차이 ≤ 3㎡ */
    area_within_3: boolean;
    area_mismatch: string[];
    /** 3. 계산에 쓴 전세에 갱신 계약이 섞였는가 */
    renewal_mixed: boolean;
    renewal_excluded: number;
    /** 4. 전세 거래가 한두 단지에 몰렸는가(상위 1개 단지 비중 > 50%) */
    concentrated: boolean;
    top1_share: number | null;
    top1_id: string | null;
    /** 5. 전세 중앙값이 그 단지 최근 전세 거래 범위(최소~최대) 안인가 */
    median_in_range: boolean;
  };
  dong_ratio_median: number | null;
}

export function floorDist(floors: readonly number[]): string {
  if (!floors.length) return '—';
  const b: Record<string, number> = { '1': 0, '2-3': 0, '4-9': 0, '10-19': 0, '20+': 0 };
  for (const f of floors) {
    if (f <= 1) b['1']!++;
    else if (f <= 3) b['2-3']!++;
    else if (f <= 9) b['4-9']!++;
    else if (f <= 19) b['10-19']!++;
    else b['20+']!++;
  }
  return Object.entries(b)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}층 ${v}`)
    .join(' · ');
}

export function diagnoseDong(x: {
  complexes: readonly DiagComplex[];
  estimates: readonly DiagEstimate[];
  rentRows: readonly DiagRentRow[];
  rents: readonly DiagRent[];
  band: AreaBand;
  periodFrom: string;
}): DongDiag {
  const ids = new Set(x.complexes.map((c) => c.complex_id));
  const recent = x.rents.filter(
    (r) =>
      r.complex_id !== null &&
      ids.has(r.complex_id) &&
      areaBand(r.area_m2) === x.band &&
      r.contract_date.slice(0, 7) >= x.periodFrom &&
      r.monthly_man === 0 &&
      r.deposit_man > 0,
  );
  const used = recent.filter((r) => r.contract_kind === '신규');
  const rows: ComplexDiag[] = x.complexes.flatMap((c) => {
    const e = x.estimates.find((r) => r.complex_id === c.complex_id && r.area_band === x.band);
    const rr = x.rentRows.find((r) => r.complex_id === c.complex_id && r.area_band === x.band);
    const js = used.filter((r) => r.complex_id === c.complex_id);
    if (!e && !rr && !js.length) return [];
    const dep = js.map((r) => r.deposit_man);
    return [
      {
        complex_id: c.complex_id,
        name: c.name,
        build_year: c.build_year,
        mid_man: e?.mid_man ?? null,
        grade: e?.grade ?? null,
        sale_n: e?.n_comps ?? 0,
        sale_area_med: e?.comps.length ? median(e.comps.map((k) => k.area_m2)) : null,
        sale_floors: floorDist(e?.comps.map((k) => k.floor) ?? []),
        jeonse_median_man: rr?.jeonse_median_man ?? null,
        jeonse_n: rr?.jeonse_n ?? 0,
        jeonse_recomputed: dep.length ? Math.round(median(dep)) : null,
        jeonse_area_med: js.length ? median(js.map((r) => r.area_m2)) : null,
        jeonse_floors: floorDist(js.map((r) => r.floor)),
        jeonse_min: dep.length ? Math.min(...dep) : null,
        jeonse_max: dep.length ? Math.max(...dep) : null,
        renewal_n: recent.filter((r) => r.complex_id === c.complex_id && r.contract_kind === '갱신')
          .length,
        ratio: rr?.jeonse_median_man && e?.mid_man ? rr.jeonse_median_man / e.mid_man : null,
      },
    ];
  });
  const withRatio = rows.filter((r) => r.ratio !== null);
  const mism = withRatio.filter(
    (r) =>
      r.sale_area_med !== null &&
      r.jeonse_area_med !== null &&
      Math.abs(r.sale_area_med - r.jeonse_area_med) > 3,
  );
  const byCx = new Map<string, number>();
  for (const r of used) byCx.set(r.complex_id!, (byCx.get(r.complex_id!) ?? 0) + 1);
  const top = [...byCx].sort((a, b) => b[1] - a[1])[0];
  const share = top && used.length ? top[1] / used.length : null;
  const nameOf = (id: string | null) => x.complexes.find((c) => c.complex_id === id)?.name ?? '';
  const sample = [...used]
    .sort((a, b) => (a.contract_date < b.contract_date ? 1 : -1))
    .slice(0, 8)
    .map((r) => ({ ...r, name: nameOf(r.complex_id) }));
  return {
    rows,
    sample,
    checks: {
      same_key: rows.every(
        (r) => r.jeonse_median_man === null || r.jeonse_median_man === r.jeonse_recomputed,
      ),
      area_within_3: mism.length === 0,
      area_mismatch: mism.map((r) => r.name),
      renewal_mixed: used.some((r) => r.contract_kind !== '신규'),
      renewal_excluded: recent.length - used.length,
      concentrated: share !== null && share > 0.5,
      top1_share: share,
      top1_id: top ? top[0] : null,
      median_in_range: rows.every(
        (r) =>
          r.jeonse_median_man === null ||
          (r.jeonse_min !== null &&
            r.jeonse_max !== null &&
            r.jeonse_median_man >= r.jeonse_min &&
            r.jeonse_median_man <= r.jeonse_max),
      ),
    },
    dong_ratio_median: withRatio.length ? median(withRatio.map((r) => r.ratio!)) : null,
  };
}

function arg(name: string, def: string): string {
  const a = process.argv.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : def;
}

const eok = (n: number | null) => (n === null ? '—' : `${(n / 10000).toFixed(2)}억`);
const p1 = (n: number | null) => (n === null ? '—' : `${(n * 100).toFixed(1)}%`);
const tf = (b: boolean) => (b ? '참' : '거짓');

function main() {
  const band = arg('band', '30') as AreaBand;
  const dongs = arg('dong', '압구정동,도곡동,세곡동').split(',');
  const cx = read<{ complexes: (DiagComplex & { dong_name: string; bjd_code: string })[] }>(
    'public',
    'data',
    'gangnam',
    'complexes.json',
  ).complexes;
  const est = read<{ rows: DiagEstimate[] }>('public', 'data', 'gangnam', 'estimates.json').rows;
  const rc = read<{ period: { from: string; to: string }; rows: DiagRentRow[] }>(
    'public',
    'data',
    'gangnam',
    'rent-compare.json',
  );
  const rents = read<{ records: DiagRent[] }>('data-src', 'derived', 'rents-matched.json').records;
  const gosi = read<{
    projects: { project_key: string; name: string; bjd_code: string; stage_label: string | null }[];
    complex_links: { complex_id: string; project_key: string; link_basis: string }[];
  }>('public', 'data', 'gangnam', 'gosi.json');
  console.log(
    `전세: rent-compare 기간 ${rc.period.from}~${rc.period.to}, 신규 전세(월세 0)만, 평형대 ${band}(전용면적 기준)`,
  );
  for (const dong of dongs) {
    const list = cx.filter((c) => c.dong_name === dong);
    const bjd = list[0]?.bjd_code ?? '';
    const d = diagnoseDong({
      complexes: list,
      estimates: est,
      rentRows: rc.rows,
      rents,
      band,
      periodFrom: rc.period.from,
    });
    console.log(
      `\n━━ ${dong} ${band}평대 · 동 전세가율 중앙값 ${p1(d.dong_ratio_median)} (n ${d.rows.filter((r) => r.ratio !== null).length})`,
    );
    console.log(
      '단지 | 건축 | 추정 중심 | 등급 | 매매 사례 | 매매 면적 중앙 | 매매 층 | 전세 중앙 | 전세 건수 | 전세 면적 중앙 | 전세 층 | 갱신(제외) | 전세가율',
    );
    for (const r of [...d.rows].sort((a, b) => b.jeonse_n - a.jeonse_n))
      console.log(
        [
          r.name,
          r.build_year ?? '—',
          eok(r.mid_man),
          r.grade ?? '—',
          r.sale_n,
          r.sale_area_med?.toFixed(1) ?? '—',
          r.sale_floors,
          eok(r.jeonse_median_man),
          r.jeonse_n,
          r.jeonse_area_med?.toFixed(1) ?? '—',
          r.jeonse_floors,
          r.renewal_n,
          p1(r.ratio),
        ].join(' | '),
      );
    console.log('전세 거래 샘플(최근 8건): 계약일 | 단지 | 전용㎡ | 층 | 보증금 | 계약구분');
    for (const s of d.sample)
      console.log(
        `  ${s.contract_date} | ${s.name} | ${s.area_m2} | ${s.floor} | ${eok(s.deposit_man)} | ${s.contract_kind ?? '—'}`,
      );
    const c = d.checks;
    const topName = list.find((x) => x.complex_id === c.top1_id)?.name ?? '—';
    console.log(`판정 1 같은 complex_id × area_band 키로 묶였나: ${tf(c.same_key)}`);
    console.log(
      `판정 2 전세·매매 전용면적 중앙값 ±3㎡ 안: ${tf(c.area_within_3)}${c.area_mismatch.length ? ` (벗어남: ${c.area_mismatch.join(', ')})` : ''}`,
    );
    console.log(
      `판정 3 계산에 쓴 전세에 갱신 계약이 섞였나: ${tf(c.renewal_mixed)} (갱신·구분 없음 ${c.renewal_excluded}건은 빼고 셈)`,
    );
    console.log(
      `판정 4 전세 거래가 한두 단지에 몰렸나(상위 1개 > 50%): ${tf(c.concentrated)} (상위 ${topName} ${p1(c.top1_share)})`,
    );
    console.log(`판정 5 전세 중앙값이 그 단지 최근 전세 범위 안: ${tf(c.median_in_range)}`);
    if (c.top1_id) {
      const top = list.find((x) => x.complex_id === c.top1_id)!;
      const links = gosi.complex_links.filter((l) => l.complex_id === top.complex_id);
      const dongProj = gosi.projects.filter((p) => p.bjd_code === bjd);
      console.log(
        `  집중 단지 ${top.name}: 건축연도 ${top.build_year ?? '—'}, 연결 사업 ${links.length ? links.map((l) => `${l.project_key}(${l.link_basis})`).join(', ') : '없음'}; 이 동 사업 ${dongProj.map((p) => `${p.name}[${p.stage_label ?? ''}]`).join(', ') || '없음'}`,
      );
    }
  }
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) main();
