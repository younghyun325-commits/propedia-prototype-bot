/**
 * 국토교통부 실거래가(강남구 11680, 최근 36개월) → data-src/derived/
 *   npm run fetch:trades
 *   npm run fetch:trades -- --source=apt-trade,apt-rent,offi-trade,offi-rent,presale   (기본 전체)
 *
 * 결과(소스별): trades.json(아파트 매매) · rents.json(아파트 전월세) · officetel-trades.json ·
 *              officetel-rents.json · presale-trades.json. 파일을 섞지 않는다.
 * - 키: .env.local DATA_GO_KR_API_KEY. 원본: data-src/raw/molit/{source}/{YYYYMM}/p{n}.xml(gitignore)
 * - 월마다 모든 쪽을 받는다(numOfRows 1000). 최근 2개월은 신고 지연이 있어 항상 새로 받고,
 *   그 전 달은 원본이 다 있으면 재사용한다.
 * - resultCode가 정상이 아니면 그 달을 실패로 기록하고 전체를 실패 처리한다(결과 파일을 바꾸지 않는다).
 * - 권한 오류(활용신청 안 됨·승인 전)는 그 소스만 건너뛰고 보고한다.
 * - 해제된 거래는 결과에서 빼고 건수를 남긴다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getSecret } from './lib/env';
import { fetchText } from './lib/http';
import { PermissionDeniedError, parseRtmsXml } from './gangnam/xml';
import {
  MOLIT_BASE,
  MOLIT_SOURCES,
  MOLIT_SOURCE_KEYS,
  dedupeIds,
  makeBjdLookup,
  missingFields,
  normalizeAptTrades,
  normalizeOfficetelTrades,
  normalizePresale,
  normalizeRents,
  recentMonths,
  type MolitSource,
  type NormalizeResult,
  type Normalized,
} from './gangnam/molit';
import {
  LAWD_CD,
  P,
  derivedFile,
  readBjdYaml,
  relPath,
  todayKst,
  writeJsonAtomic,
  type DerivedHeader,
} from './gangnam/common';

export const PERIOD_MONTHS = 36;
/** 신고 지연 때문에 항상 새로 받는 최근 개월 수 */
export const ALWAYS_REFRESH_MONTHS = 2;

export const OUTPUT_FILE: Record<MolitSource, string> = {
  'apt-trade': derivedFile('trades.json'),
  'apt-rent': derivedFile('rents.json'),
  'offi-trade': derivedFile('officetel-trades.json'),
  'offi-rent': derivedFile('officetel-rents.json'),
  presale: derivedFile('presale-trades.json'),
};

export interface MonthStat {
  month: string;
  /** 응답 totalCount */
  total: number;
  /** 결과에 남긴 건수 */
  kept: number;
  /** 해제라서 뺀 건수 */
  cancelled: number;
  /** 필수 값을 읽지 못해 뺀 건수 */
  skipped: number;
  pages: number;
  from_cache: boolean;
}

export interface DerivedTradesFile<T> extends DerivedHeader {
  source: MolitSource;
  lawd_cd: string;
  period: { from: string; to: string };
  months: MonthStat[];
  cancelled_excluded: number;
  skipped_invalid: number;
  /** 같은 id가 또 나와 "-2"를 붙인 수 */
  duplicate_ids: number;
  /** 분양권: 구분 필드(ownershipGbn)가 응답에 없었으면 false */
  trade_kind_field?: boolean;
  records: T[];
}

const ym = (m: string) => m.replace('-', '');

interface MonthRaw {
  pages: string[];
  fromCache: boolean;
}

async function fetchMonth(
  source: MolitSource,
  month: string,
  key: string,
  useCache: boolean,
): Promise<MonthRaw & { calls: number }> {
  const dir = path.join(P.rawMolit, source, ym(month));
  const metaFile = path.join(dir, 'meta.json');
  if (useCache && fs.existsSync(metaFile)) {
    const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')) as { pages: number };
    const files = Array.from({ length: meta.pages }, (_, i) => path.join(dir, `p${i + 1}.xml`));
    if (files.every((f) => fs.existsSync(f))) {
      return { pages: files.map((f) => fs.readFileSync(f, 'utf8')), fromCache: true, calls: 0 };
    }
  }
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const pages: string[] = [];
  let got = 0;
  let calls = 0;
  for (let page = 1; ; page++) {
    const url =
      `${MOLIT_BASE}/${MOLIT_SOURCES[source].path}?serviceKey=${encodeURIComponent(key)}` +
      `&LAWD_CD=${LAWD_CD}&DEAL_YMD=${ym(month)}&pageNo=${page}&numOfRows=1000`;
    const label = `${source} ${month} ${page}쪽`;
    const text = await fetchText(url, {
      label,
      secrets: [key],
      backoffMs: 2000,
      // 게이트웨이 일시 오류는 다시 시도한다. 권한 오류는 다시 시도해도 같으므로 그대로 둔다.
      check: (t) => {
        try {
          parseRtmsXml(String(t), label);
        } catch (e) {
          if (e instanceof PermissionDeniedError) return;
          throw e;
        }
      },
    });
    calls++;
    const parsed = parseRtmsXml(text, label); // 권한 오류면 여기서 던진다
    fs.writeFileSync(path.join(dir, `p${page}.xml`), text, 'utf8');
    pages.push(text);
    got += parsed.items.length;
    if (got >= parsed.totalCount || parsed.items.length === 0) break;
  }
  fs.writeFileSync(
    metaFile,
    JSON.stringify({ pages: pages.length, fetched_at: new Date().toISOString() }),
  );
  return { pages, fromCache: false, calls };
}

function normalize(
  source: MolitSource,
  items: Record<string, string>[],
  lookup: ReturnType<typeof makeBjdLookup>,
): NormalizeResult<Normalized> {
  switch (source) {
    case 'apt-trade':
      return normalizeAptTrades(items);
    case 'apt-rent':
      return normalizeRents(items, 'apt', lookup);
    case 'offi-trade':
      return normalizeOfficetelTrades(items, lookup);
    case 'offi-rent':
      return normalizeRents(items, 'officetel', lookup);
    case 'presale':
      return normalizePresale(items, lookup);
  }
}

function parseSources(argv: string[]): MolitSource[] {
  const arg = argv.find((a) => a.startsWith('--source='));
  if (!arg) return [...MOLIT_SOURCE_KEYS];
  const list = arg
    .slice('--source='.length)
    .split(',')
    .map((s) => s.trim());
  const bad = list.filter((s) => !MOLIT_SOURCE_KEYS.includes(s as MolitSource));
  if (bad.length)
    throw new Error(`알 수 없는 소스: ${bad.join(', ')} (가능: ${MOLIT_SOURCE_KEYS.join(', ')})`);
  return list as MolitSource[];
}

async function main() {
  const key = getSecret('DATA_GO_KR_API_KEY');
  if (!key) {
    console.error('DATA_GO_KR_API_KEY가 없어요. .env.local에 넣은 뒤 다시 실행하세요');
    process.exit(1);
  }
  const sources = parseSources(process.argv);
  const bjd = readBjdYaml();
  if (bjd.length === 0) {
    console.error(`${relPath(P.bjdYaml)}가 없어요. 먼저 npm run fetch:complexes를 실행하세요`);
    process.exit(1);
  }
  const lookup = makeBjdLookup(bjd);
  const bjdByCode = new Map(bjd.map((b) => [b.code, b.name]));
  const today = todayKst();
  const months = recentMonths(today, PERIOD_MONTHS);
  const refreshFrom = months[months.length - ALWAYS_REFRESH_MONTHS]!;
  console.log(
    `기간 ${months[0]} ~ ${months[months.length - 1]} (${months.length}개월), 소스 ${sources.join(', ')}`,
  );
  console.log(
    `호출 수 상한(예상): ${sources.length}소스 × ${months.length}개월 × 1~3쪽 = ${sources.length * months.length}~${sources.length * months.length * 3}회. ` +
      '서비스별 일일 한도는 data.go.kr 마이페이지에서 확인하세요(상세 페이지 본문에는 없음)',
  );

  const failures: string[] = [];
  const skippedSources: string[] = [];
  const outputs: { file: string; data: DerivedTradesFile<Normalized>; source: MolitSource }[] = [];
  let totalCalls = 0;

  for (const source of sources) {
    const fetchedAt = new Date().toISOString();
    const records: Normalized[] = [];
    const stats: MonthStat[] = [];
    let cancelledAll = 0;
    let skippedAll = 0;
    let noKindField = false;
    let denied = false;
    const sourceErrors: string[] = [];
    const unknownDong = new Set<string>();
    for (const month of months) {
      let raw: MonthRaw;
      try {
        const r = await fetchMonth(source, month, key, month < refreshFrom);
        totalCalls += r.calls;
        raw = r;
      } catch (e) {
        if (e instanceof PermissionDeniedError) {
          denied = true;
          skippedSources.push(`${source}: ${e.message}`);
          break;
        }
        sourceErrors.push(`${source} ${month}: ${e instanceof Error ? e.message : String(e)}`);
        continue;
      }
      const parsed = raw.pages.map((t, i) => parseRtmsXml(t, `${source} ${month} ${i + 1}쪽`));
      const items = parsed.flatMap((p) => p.items);
      const total = parsed[0]?.totalCount ?? 0;
      if (items.length !== total) {
        sourceErrors.push(
          `${source} ${month}: totalCount ${total}건 중 ${items.length}건만 받았어요`,
        );
      }
      const miss = missingFields(source, items);
      if (miss.length)
        sourceErrors.push(`${source} ${month}: 응답에 필드가 없어요: ${miss.join(', ')}`);
      // 아파트 매매의 umdCd·umdNm이 법정동 목록과 맞는지(목록 확인용)
      if (source === 'apt-trade') {
        for (const it of items) {
          const code = `${it.sggCd ?? ''}${it.umdCd ?? ''}`;
          const name = bjdByCode.get(code);
          if (name !== (it.umdNm ?? '').trim()) unknownDong.add(`${code} ${it.umdNm ?? ''}`);
        }
      }
      const n = normalize(source, items, lookup);
      for (const s of n.skipped) {
        if (s.reason === '법정동 코드 없음') unknownDong.add(`(이름) ${s.raw.umdNm ?? ''}`);
      }
      if (n.noKindField) noKindField = true;
      const kept: Normalized[] = [];
      let cancelled = 0;
      for (const r of n.rows) {
        if ('cancelled' in r && r.cancelled) cancelled++;
        else kept.push(r);
      }
      records.push(...kept);
      cancelledAll += cancelled;
      skippedAll += n.skipped.length;
      stats.push({
        month,
        total,
        kept: kept.length,
        cancelled,
        skipped: n.skipped.length,
        pages: raw.pages.length,
        from_cache: raw.fromCache,
      });
    }
    if (denied) continue;
    if (unknownDong.size) {
      sourceErrors.push(
        `${source}: ${relPath(P.bjdYaml)}에 없는 법정동: ${[...unknownDong].slice(0, 10).join(', ')}`,
      );
    }
    if (sourceErrors.length) {
      failures.push(...sourceErrors);
      continue;
    }
    records.sort((a, b) =>
      a.contract_date === b.contract_date
        ? a.trade_id < b.trade_id
          ? -1
          : 1
        : a.contract_date < b.contract_date
          ? -1
          : 1,
    );
    const dup = dedupeIds(records);
    const data: DerivedTradesFile<Normalized> = {
      generated_at: fetchedAt,
      sources: [
        {
          title: MOLIT_SOURCES[source].title,
          url: MOLIT_SOURCES[source].page,
          fetched_at: fetchedAt,
        },
      ],
      source,
      lawd_cd: LAWD_CD,
      period: { from: months[0]!, to: months[months.length - 1]! },
      months: stats,
      cancelled_excluded: cancelledAll,
      skipped_invalid: skippedAll,
      duplicate_ids: dup,
      ...(source === 'presale' ? { trade_kind_field: !noKindField } : {}),
      records,
    };
    outputs.push({ file: OUTPUT_FILE[source], data, source });
  }

  console.log(`API 호출 ${totalCalls}회`);
  for (const s of skippedSources) console.warn(`권한 오류로 건너뜀 → ${s}`);
  if (failures.length) {
    console.error(`수집 실패 ${failures.length}건. 결과 파일을 바꾸지 않았어요`);
    for (const f of failures.slice(0, 30)) console.error(`  - ${f}`);
    process.exit(1);
  }
  writeJsonAtomic(
    outputs.map((o) => ({ file: o.file, data: o.data })),
    (parsed) => {
      const errs: string[] = [];
      for (const o of outputs) {
        const f = parsed.get(o.file) as DerivedTradesFile<Normalized>;
        if (f.records.length !== o.data.records.length)
          errs.push(`${o.source}: 레코드 수가 달라요`);
        const ids = new Set(f.records.map((r) => r.trade_id));
        if (ids.size !== f.records.length) errs.push(`${o.source}: trade_id 중복`);
        if (
          o.source === 'apt-trade' &&
          f.records.some(
            (r) => !('trade_kind' in r) || r.trade_kind !== 'sale' || r.property_type !== 'apt',
          )
        ) {
          errs.push('trades.json에 아파트 매매가 아닌 레코드가 있어요');
        }
      }
      return errs;
    },
  );
  for (const o of outputs) {
    const d = o.data;
    console.log(
      `${o.source}: ${d.records.length.toLocaleString()}건 (해제 제외 ${d.cancelled_excluded}, 값 오류 제외 ${d.skipped_invalid}, id 중복 ${d.duplicate_ids})` +
        `${d.trade_kind_field === false ? ' · 분양권/입주권 구분 필드 없음 → 모두 presale_right' : ''} → ${relPath(o.file)}`,
    );
  }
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
