/**
 * P19 E 데이터 현황(개발 전용). /dev/status 화면(개발·미리보기 서버 미들웨어 /data/dev/data-status.json)과
 * `npm run report:data`(docs/DATA_ASOF.md)가 같은 함수를 쓴다.
 * - 숫자는 JSON 파일에서 **읽기만** 한다(배열 길이·필드 값). 파일 크기·gzip 크기만 여기서 잰다.
 * - 운영 빌드(dist)에 들어가지 않는다(public/에 결과를 두지 않음, check:dist가 '/data/dev/' 경로를 막음).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export interface FileStatus {
  path: string;
  bytes: number;
  gzip: number;
  generated_at: string | null;
  source_as_of: string | null;
  /** 어느 필드에서 기준일을 읽었는지 */
  as_of_field: string | null;
  count: number | null;
  count_field: string | null;
  excluded: number | null;
  excluded_detail: string | null;
}

export interface RuleStatus {
  rule_key: string;
  category: string;
  label: string;
  verified: boolean;
  value_null: boolean;
  checked_on: string | null;
  /** P23 D4 보류(status: parked)면 사유(status_note), 아니면 null */
  parked: string | null;
}

export interface DisabledFeature {
  feature: string;
  where: string;
  reason: string;
  /** 켜는 조건 */
  enable_when: string;
  /** HUMAN_TODO 번호(H-nn) */
  todo: string | null;
}

export interface GradeCounts {
  A: number;
  B: number;
  C: number;
  none: number;
  total: number;
}

export interface DataStatus {
  generated_at: string;
  files: FileStatus[];
  rules: { total: number; verified: number; unverified_with_value: number; null_value: number; rows: RuleStatus[] };
  disabled: DisabledFeature[];
  estimates: {
    apartment: GradeCounts & { base_month: string | null };
    officetel: GradeCounts & { base_month: string | null };
    rolling: {
      source: string;
      window: string | null;
      n: number | null;
      median_abs_error: number | null;
      a_median_abs_error: number | null;
      in_range: number | null;
    } | null;
    officetel_rolling: { window: string | null; n: number | null; median_abs_error: number | null; in_range: number | null } | null;
  };
}

/** 자료 파일 표에 넣을 파일(public/data 기준). map/**는 한 줄로 묶는다 */
export const STATUS_FILES = [
  'gangnam/estimates.json',
  'gangnam/index.json',
  'gangnam/rent-compare.json',
  'gangnam/rent-ranges.json',
  'gangnam/gosi.json',
  'gangnam/officetel-estimates.json',
  'gangnam/officetel-rent-compare.json',
  'gangnam/officetel-trades.json',
  'gangnam/officetels.json',
  'gangnam/officetels-complexes.json',
  'gangnam/complex-education.json',
  'gangnam/school-zones.geojson',
  'gangnam/brokers.json',
  'gangnam/brokers-detail.json',
  'gangnam/bjd-adjacency.json',
  'gangnam/complexes.json',
  'gangnam/trades.json',
  'rates.json',
  'indices.json',
  'rules.json',
  // P30 규제 지정 정보(data-src/regulations.yaml)
  'regulations.json',
  // P50 단지 대표점·건물 윤곽·필지 경계(브이월드 연속지적도, 받은 날 source.fetched_on)
  'gangnam/complex-points.json',
  'gangnam/complex-footprints.json',
  'gangnam/complex-parcels.json',
] as const;

/** 꺼 둔 기능(화면에서 "지금은 쓰지 않아요 + 이유"로만 보이는 것). 켜는 조건은 HUMAN_TODO 번호 */
export const DISABLED_FEATURES: readonly DisabledFeature[] = [
  {
    feature: 'S&P500 비교 기준(원화·달러)',
    where: 'S10 비교 기준 주가지수 탭, S11 비교 기준별 표',
    reason: '재배포·저장을 허락하는 출처를 확인하지 못함(FRED·S&P DJI 약관)',
    enable_when: '출처 허락 또는 다른 이름의 지수로 결정',
    todo: 'H-25',
  },
  {
    feature: '어린이집·유치원 가까움(교육 항목)',
    where: 'S01 선호 조건, S12·S13 교육 판정',
    reason: '좌표가 있는 최신 공개 자료가 없음(2019년 표준데이터·공공누리 4유형·인증키 필요)',
    enable_when: '어린이집정보공개포털·유치원알리미 키 발급',
    todo: 'H-26',
  },
  {
    feature: '공시가격 방식(배수법 M1b·현실화율 역산 M2)',
    where: '추정 시세(S06·S12), 추정 없음 행',
    reason: '공시가격 파일 열 배치 미확정(official-apt-layout.yaml confirmed: false)',
    enable_when: '공시가격 3호 직접 대조',
    todo: 'H-16',
  },
  {
    feature: '진짜 흐림(지도 동 강조 backdrop-filter)',
    where: 'S13 동네 지도',
    reason: '성능 확인 전, 운영 빌드는 늘 꺼짐',
    enable_when: '실제 브라우저 확인 뒤 결정',
    todo: 'H-24',
  },
  {
    feature: '참고 WMS 3종·기준일 타임라인·버스 노선·반경 보기',
    where: 'S13 레이어 패널',
    reason: '서버 프록시가 필요하거나 이식 범위 밖',
    enable_when: '다시 넣기로 결정',
    todo: 'H-43',
  },
  {
    feature: '매물 유형 빌라·단독·재건축, 선호 조건 세대·주거 환경·가격·권리·입주',
    where: 'S01 매물 조건',
    reason: '자료·판정 기준이 없음',
    enable_when: '항목 정의와 자료 출처 결정',
    todo: 'H-44',
  },
  {
    feature: '건축물대장(동별 사용승인일·높이·평형 구성)',
    where: 'S13 건물 나이·인스펙터(대장 대신 GIS·단지 정보 날짜)',
    reason: '건축HUB 서비스키 활용 신청 전(403). 동별 건물 파일(3D)은 P42h-2에 H-54 확정으로 켬(FEATURES.buildingFiles true)',
    enable_when: '활용 신청 승인',
    todo: 'H-54',
  },
];

const readJson = (f: string): unknown => JSON.parse(fs.readFileSync(f, 'utf8'));
const obj = (x: unknown): Record<string, unknown> =>
  x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {};
const str = (x: unknown): string | null => (typeof x === 'string' && x ? x : null);

/** 기준일 필드 순서(먼저 있는 것) */
function asOfOf(j: Record<string, unknown>): { v: string | null; field: string | null } {
  const cands: [string, unknown][] = [
    ['source_as_of', j.source_as_of],
    ['base_date', j.base_date],
    ['base_month', j.base_month],
    ['period.to', obj(j.period).to],
    ['as_of', j.as_of],
    ['built_on', j.built_on],
    ['coord.base_date', obj(j.coord).base_date],
    // P50 건물 윤곽(source.as_of = GIS 기준일)·필지 경계(source.fetched_on = 받은 날)
    ['source.as_of', obj(j.source).as_of],
    ['source.fetched_on', obj(j.source).fetched_on],
  ];
  for (const [f, v] of cands) if (str(v)) return { v: str(v), field: f };
  // P30 regulations.json: 항목별 asOf(확인한 날) 중 가장 늦은 날
  if (Array.isArray(j.regulations)) {
    const last = (j.regulations as unknown[]).map((r) => str(obj(r).asOf)).filter((x): x is string => !!x).sort().at(-1);
    if (last) return { v: last, field: 'regulations[].asOf(가장 늦은 날)' };
  }
  // rates.json: 시계열 마지막 달 중 가장 늦은 달
  if (Array.isArray(j.series)) {
    const last = (j.series as unknown[])
      .map((s) => {
        const latest = str(obj(obj(s).latest).month);
        if (latest) return latest;
        const pts = obj(s).history;
        return Array.isArray(pts) && pts.length ? str(obj(pts[pts.length - 1]).month) : null;
      })
      .filter((x): x is string => !!x)
      .sort()
      .at(-1);
    if (last) return { v: last, field: 'series[].latest.month(가장 늦은 달)' };
  }
  // complex-education.json: 출처별 as_of 중 가장 늦은 날
  const srcs = obj(j.sources);
  const dates = Object.values(srcs)
    .map((s) => str(obj(s).as_of))
    .filter((x): x is string => !!x)
    .sort();
  if (dates.length) return { v: dates.at(-1)!, field: 'sources.*.as_of(가장 늦은 날)' };
  if (Array.isArray(j.sources)) {
    const f = (j.sources as unknown[])
      .map((s) => str(obj(s).fetched_at))
      .filter((x): x is string => !!x)
      .sort()
      .at(-1);
    if (f) return { v: f.slice(0, 10), field: 'sources[].fetched_at' };
  }
  return { v: null, field: null };
}

const COUNT_FIELDS = ['rows', 'complexes', 'brokers', 'groups', 'features', 'buildings', 'documents', 'rules', 'series', 'regulations'];

function countOf(j: Record<string, unknown>): { n: number | null; field: string | null } {
  for (const k of COUNT_FIELDS) if (Array.isArray(j[k])) return { n: (j[k] as unknown[]).length, field: k };
  if (j.details && typeof j.details === 'object') return { n: Object.keys(j.details).length, field: 'details' };
  if (j.adjacency && typeof j.adjacency === 'object') return { n: Object.keys(j.adjacency).length, field: 'adjacency' };
  if (j.series && typeof j.series === 'object') return { n: Object.keys(j.series).length, field: 'series' };
  return { n: null, field: null };
}

function excludedOf(j: Record<string, unknown>): { n: number | null; detail: string | null } {
  const e = obj(j.excluded);
  const entries = Object.entries(e).filter(([, v]) => typeof v === 'number') as [string, number][];
  if (entries.length) {
    return { n: entries.reduce((a, [, v]) => a + v, 0), detail: entries.map(([k, v]) => `${k} ${v}`).join(', ') };
  }
  if (typeof j.cancelled_excluded_12m === 'number')
    return { n: j.cancelled_excluded_12m, detail: `해제 거래(최근 12개월) ${j.cancelled_excluded_12m}` };
  return { n: null, detail: null };
}

const gz = (buf: Buffer) => zlib.gzipSync(buf, { level: 9 }).length;

export function fileStatus(dataDir: string, rel: string): FileStatus {
  const f = path.join(dataDir, ...rel.split('/'));
  const buf = fs.readFileSync(f);
  const j = obj(JSON.parse(buf.toString('utf8')));
  const a = asOfOf(j);
  const c = countOf(j);
  const e = excludedOf(j);
  return {
    path: rel,
    bytes: buf.length,
    gzip: gz(buf),
    generated_at: str(j.generated_at) ?? str(j.exported_at),
    source_as_of: a.v,
    as_of_field: a.field,
    count: c.n,
    count_field: c.field,
    excluded: e.n,
    excluded_detail: e.detail,
  };
}

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });
}

/** public/data/map/** 한 줄 요약(파일 수·합계 크기·gzip 합계, 기준일은 snapshot-summary.json) */
export function mapStatus(dataDir: string): FileStatus {
  const dir = path.join(dataDir, 'map');
  const files = walk(dir);
  let bytes = 0;
  let gzip = 0;
  for (const f of files) {
    const b = fs.readFileSync(f);
    bytes += b.length;
    gzip += gz(b);
  }
  const sumFile = path.join(dir, 'snapshot-summary.json');
  const sum = fs.existsSync(sumFile) ? obj(readJson(sumFile)) : {};
  return {
    path: 'map/**',
    bytes,
    gzip,
    generated_at: str(sum.exported_at),
    source_as_of: str(sum.as_of),
    as_of_field: 'snapshot-summary.json as_of',
    count: files.length,
    count_field: '파일 수',
    excluded: null,
    excluded_detail: '제외 사유는 SNAPSHOT.json(/dev/map-status)',
  };
}

const grades = (rows: unknown[]): GradeCounts => {
  const g: GradeCounts = { A: 0, B: 0, C: 0, none: 0, total: rows.length };
  for (const r of rows) {
    const v = obj(r).grade;
    if (v === 'A' || v === 'B' || v === 'C') g[v]++;
    else g.none++;
  }
  return g;
};

export function buildDataStatus(root: string, now: Date = new Date()): DataStatus {
  const dataDir = path.join(root, 'public', 'data');
  const files = [...STATUS_FILES.map((f) => fileStatus(dataDir, f)), mapStatus(dataDir)];

  const rulesFile = obj(readJson(path.join(dataDir, 'rules.json')));
  const rows: RuleStatus[] = (Array.isArray(rulesFile.rules) ? rulesFile.rules : []).map((r) => {
    const x = obj(r);
    return {
      rule_key: String(x.rule_key),
      category: String(x.category),
      label: String(x.label ?? ''),
      verified: x.verified === true,
      value_null: x.value === null,
      checked_on: str(x.checked_on),
      parked: x.status === 'parked' ? (str(x.status_note) ?? '보류') : null,
    };
  });
  rows.sort((a, b) => Number(a.verified) - Number(b.verified) || a.rule_key.localeCompare(b.rule_key));

  const est = obj(readJson(path.join(dataDir, 'gangnam', 'estimates.json')));
  const oEst = obj(readJson(path.join(dataDir, 'gangnam', 'officetel-estimates.json')));
  const btFile = path.join(root, 'evals', 'price_backtest.json');
  let rolling: DataStatus['estimates']['rolling'] = null;
  if (fs.existsSync(btFile)) {
    const r = obj(obj(obj(obj(readJson(btFile)).by_official).off).rolling);
    const ov = obj(r.overall);
    const months = Array.isArray(r.eval_months) ? (r.eval_months as string[]) : [];
    rolling = {
      source: 'evals/price_backtest.json(공시가격 미사용, rolling)',
      window: months.length ? `${months[0]}~${months.at(-1)}` : null,
      n: typeof ov.n === 'number' ? ov.n : null,
      median_abs_error: typeof ov.median_abs_error === 'number' ? ov.median_abs_error : null,
      a_median_abs_error:
        typeof obj(obj(r.by_grade).A).median_abs_error === 'number'
          ? (obj(obj(r.by_grade).A).median_abs_error as number)
          : null,
      in_range: typeof ov.in_range === 'number' ? ov.in_range : null,
    };
  }
  const ob = obj(oEst.backtest);
  const ow = obj(ob.window);
  const officetelRolling = Object.keys(ob).length
    ? {
        window: str(ow.from) && str(ow.to) ? `${String(ow.from)}~${String(ow.to)}` : null,
        n: typeof ob.n === 'number' ? ob.n : null,
        median_abs_error: typeof ob.median_abs_error === 'number' ? ob.median_abs_error : null,
        in_range: typeof ob.in_range === 'number' ? ob.in_range : null,
      }
    : null;

  return {
    generated_at: now.toISOString(),
    files,
    rules: {
      total: rows.length,
      verified: rows.filter((r) => r.verified).length,
      unverified_with_value: rows.filter((r) => !r.verified && !r.value_null).length,
      null_value: rows.filter((r) => r.value_null).length,
      rows,
    },
    disabled: [...DISABLED_FEATURES],
    estimates: {
      apartment: { ...grades(Array.isArray(est.rows) ? est.rows : []), base_month: str(est.base_month) },
      officetel: { ...grades(Array.isArray(oEst.rows) ? oEst.rows : []), base_month: str(oEst.base_month) },
      rolling,
      officetel_rolling: officetelRolling,
    },
  };
}

const kb = (n: number) => `${(n / 1000).toFixed(1)}KB`;
const pct = (x: number | null) => (x === null ? '-' : `${(x * 100).toFixed(2)}%`);
const cell = (x: unknown) => (x === null || x === undefined || x === '' ? '-' : String(x).replace(/\|/g, '/'));

/** docs/DATA_ASOF.md 본문 */
export function dataStatusMarkdown(s: DataStatus): string {
  const L: string[] = [];
  L.push('# 데이터 기준일·현황 (DATA_ASOF)');
  L.push('');
  L.push(`\`npm run report:data\`가 public/data·evals에서 읽어 만든 문서다(새로 계산한 숫자 없음, 크기만 잼). 만든 시각 ${s.generated_at}.`);
  L.push('같은 내용을 개발 서버 `/dev/status`에서 볼 수 있다.');
  L.push('');
  L.push('## 1. 자료 파일');
  L.push('');
  L.push('| 경로(public/data) | 크기 | gzip | generated_at | 기준일(필드) | 건수(필드) | 제외 |');
  L.push('| --- | ---: | ---: | --- | --- | ---: | --- |');
  for (const f of s.files)
    L.push(
      `| ${f.path} | ${kb(f.bytes)} | ${kb(f.gzip)} | ${cell(f.generated_at?.slice(0, 19))} | ${cell(f.source_as_of)}${f.as_of_field ? ` (${f.as_of_field})` : ''} | ${cell(f.count?.toLocaleString('en-US'))}${f.count_field ? ` (${f.count_field})` : ''} | ${f.excluded === null ? cell(f.excluded_detail) : `${f.excluded.toLocaleString('en-US')}: ${cell(f.excluded_detail)}`} |`,
    );
  if (s.files.some((f) => f.path === 'regulations.json')) {
    L.push('');
    L.push('- `regulations.json`(원본 `data-src/regulations.yaml`, P30): 규제 지정 정보 3건, 출처는 언론 보도라 모두 확인 전. **다음 확인: 2026년 12월 정부 결정 발표 직후**(validUntil·pending·verified 갱신, HUMAN_TODO H-53).');
    L.push('- `complex-buildings.json`·`complex-units.json`(P34, `npm run build:register`): 건축물대장은 서비스키 활용 신청 전이라 받지 못함(register.status unavailable). 대표 사용승인일은 GIS건물통합정보(2026-11-09 파일) → 공동주택 단지 정보 → 실거래 건축연도로 채움, 평형 구성은 비어 있음. 동별 건물 파일 `buildings/`는 git 제외·배포 안 함(HUMAN_TODO H-54).');
  }
  L.push('');
  L.push('## 2. 규칙');
  L.push('');
  L.push(`**검증된 규칙 ${s.rules.verified} / 전체 ${s.rules.total}** (미검증 중 값 있음 ${s.rules.unverified_with_value} — HUMAN_TODO H-01, 값 없음 ${s.rules.null_value} — HUMAN_TODO H-15, 화면에 "반영 안 됨")`);
  L.push('');
  L.push('| rule_key | 분류 | 이름 | 검증 | 값 | 확인일 | 보류 |');
  L.push('| --- | --- | --- | --- | --- | --- | --- |');
  for (const r of s.rules.rows)
    L.push(`| ${r.rule_key} | ${r.category} | ${cell(r.label)} | ${r.verified ? '검증' : '미검증'} | ${r.value_null ? '없음(반영 안 됨)' : '있음'} | ${cell(r.checked_on)} | ${r.parked ? `보류(${cell(r.parked)})` : '-'} |`);
  L.push('');
  L.push('## 3. 꺼 둔 기능과 이유');
  L.push('');
  L.push('| 기능 | 화면 | 이유 | 켜는 조건 | HUMAN_TODO |');
  L.push('| --- | --- | --- | --- | --- |');
  for (const d of s.disabled) L.push(`| ${d.feature} | ${d.where} | ${d.reason} | ${d.enable_when} | ${cell(d.todo)} |`);
  L.push('');
  L.push('## 4. 추정 현황');
  L.push('');
  L.push('| 유형 | 기준월 | A | B | C | 추정 없음 | 전체(단지×평형대) |');
  L.push('| --- | --- | ---: | ---: | ---: | ---: | ---: |');
  for (const [name, g] of [
    ['아파트', s.estimates.apartment],
    ['오피스텔', s.estimates.officetel],
  ] as const)
    L.push(`| ${name} | ${cell(g.base_month)} | ${g.A} | ${g.B} | ${g.C} | ${g.none} | ${g.total} |`);
  L.push('');
  const r = s.estimates.rolling;
  if (r)
    L.push(
      `- 아파트 롤링 백테스트(${r.source}, ${cell(r.window)}, ${cell(r.n)}건): 전체 중앙 절대오차율 ${pct(r.median_abs_error)} · A등급 ${pct(r.a_median_abs_error)} · 범위 안 비율 ${pct(r.in_range)}`,
    );
  const o = s.estimates.officetel_rolling;
  if (o)
    L.push(
      `- 오피스텔 롤링 백테스트(officetel-estimates.json backtest, ${cell(o.window)}, ${cell(o.n)}건): 중앙 절대오차율 ${pct(o.median_abs_error)} · 범위 안 비율 ${pct(o.in_range)}`,
    );
  L.push('');
  return L.join('\n');
}
