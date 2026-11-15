/**
 * ECOS 응답 → rates.json 변환과 검증. 순수 함수(네트워크·파일 없음). 테스트가 픽스처로 부른다.
 */
import { z } from 'zod';
import {
  RatesFileSchema,
  type DataSource,
  type RatePoint,
  type RateSeries,
  type RatesFile,
} from '../src/data/types';

export const ECOS_SOURCE: DataSource = {
  title: '한국은행 경제통계시스템(ECOS) 금융기관 가중평균금리',
  url: 'https://ecos.bok.or.kr',
};

export const HISTORY_MONTHS = 36;

/** 앱이 쓰는 시계열 key(ecos-series.yaml과 같아야 한다) */
export const REQUIRED_SERIES_KEYS = [
  'deposit.term',
  'savings.total',
  'loan.total',
  'loan.mortgage',
  'loan.mortgage.fixed',
  'loan.mortgage.variable',
  'loan.credit',
] as const;

// ── 설정(ecos-series.yaml) ──────────────────────────────────

export const EcosSeriesRowSchema = z.strictObject({
  key: z.string().min(1),
  label: z.string().min(1),
  stat_code: z.string().min(1).nullable(),
  item_code: z.string().min(1).nullable(),
  ecos_item_name: z.string().min(1).nullable(),
  cycle: z.literal('M', { error: "cycle은 월별 'M'이어야 합니다" }),
  /** P16: 'index'는 주가지수·환율(fetch:indices가 쓴다). 없으면 금리(fetch:rates) */
  group: z.enum(['rate', 'index']).optional(),
  /** P16 두 번째 항목(환율 표의 측정항목 '말일자료' 등) */
  item_code2: z.string().min(1).optional(),
  ecos_item_name2: z.string().min(1).optional(),
});
export type EcosSeriesRow = z.infer<typeof EcosSeriesRowSchema>;
/** fetch:rates가 받는 금리 행(group이 index가 아닌 것) */
export const isRateSeries = (r: { group?: string }) => r.group !== 'index';

export type ConfirmedSeries = EcosSeriesRow & {
  stat_code: string;
  item_code: string;
  ecos_item_name: string;
};

export type ConfigResult =
  { ok: true; series: ConfirmedSeries[] } | { ok: false; errors: string[] };

export function validateSeriesConfig(raw: unknown): ConfigResult {
  const parsed = z.array(EcosSeriesRowSchema).safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => `ecos-series.yaml ${i.path.join('.')}: ${i.message}`),
    };
  }
  const errors: string[] = [];
  const keys = parsed.data.map((r) => r.key);
  for (const k of REQUIRED_SERIES_KEYS) {
    if (!keys.includes(k)) errors.push(`ecos-series.yaml에 ${k} 행이 없어요`);
  }
  for (const r of parsed.data) {
    if (r.stat_code === null || r.item_code === null || r.ecos_item_name === null) {
      errors.push(
        `${r.key}: 통계 코드가 아직 확정되지 않았어요(stat_code·item_code·ecos_item_name). ` +
          'npm run fetch:rates -- --discover로 후보를 찾고 확인한 뒤 채우세요',
      );
    }
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, series: parsed.data as ConfirmedSeries[] };
}

// ── 응답 파싱 ────────────────────────────────────────────────

const EcosRowSchema = z.looseObject({
  STAT_CODE: z.string(),
  ITEM_CODE1: z.string(),
  ITEM_NAME1: z.string(),
  TIME: z.string(),
  DATA_VALUE: z.string(),
  UNIT_NAME: z.string().optional(),
});
export type EcosRow = z.infer<typeof EcosRowSchema>;

interface EcosEnvelope {
  RESULT?: { CODE?: string; MESSAGE?: string };
  [service: string]: unknown;
}

/** ECOS 서비스 응답({서비스명: {row: [...]}})에서 행을 꺼낸다. 오류 응답(RESULT)이면 한국어 오류. */
export function ecosRows(json: unknown, service: string, label: string): unknown[] {
  const o = (json ?? {}) as EcosEnvelope;
  if (o.RESULT) {
    throw new Error(`${label}: ECOS 오류 ${o.RESULT.CODE ?? ''} ${o.RESULT.MESSAGE ?? ''}`.trim());
  }
  const body = o[service] as { row?: unknown } | undefined;
  if (!body || !Array.isArray(body.row)) {
    throw new Error(`${label}: ECOS 응답 형식이 예상과 달라요(${service}.row 없음)`);
  }
  return body.row;
}

/** StatisticSearch 응답에서 행 목록을 꺼낸다. */
export function parseEcosSearch(json: unknown, label: string): EcosRow[] {
  const rows = z.array(EcosRowSchema).safeParse(ecosRows(json, 'StatisticSearch', label));
  if (!rows.success) {
    throw new Error(`${label}: ECOS StatisticSearch 행 형식이 예상과 달라요`);
  }
  return rows.data;
}

/** "202608" → "2026-08" */
export function ecosMonth(time: string): string {
  if (!/^\d{6}$/.test(time)) throw new Error(`월 형식이 YYYYMM이 아닙니다: ${time}`);
  return `${time.slice(0, 4)}-${time.slice(4)}`;
}

/** 응답 행이 설정의 코드·항목명과 맞는지. 다르면 코드 선택이 틀린 것이다. */
export function checkRows(cfg: ConfirmedSeries, rows: readonly EcosRow[]): string[] {
  if (rows.length === 0) return [`${cfg.key}: 받은 값이 없어요`];
  for (const r of rows) {
    if (r.STAT_CODE !== cfg.stat_code || r.ITEM_CODE1 !== cfg.item_code) {
      return [`${cfg.key}: 응답 코드(${r.STAT_CODE}/${r.ITEM_CODE1})가 설정과 달라요`];
    }
    if (r.ITEM_NAME1 !== cfg.ecos_item_name) {
      return [
        `${cfg.key}: ECOS 항목명이 설정과 달라요(응답 "${r.ITEM_NAME1}" / 설정 "${cfg.ecos_item_name}")`,
      ];
    }
    if (r.UNIT_NAME !== undefined && !r.UNIT_NAME.includes('%')) {
      return [`${cfg.key}: 단위가 %가 아니에요(${r.UNIT_NAME})`];
    }
  }
  return [];
}

export function toSeries(
  cfg: ConfirmedSeries,
  rows: readonly EcosRow[],
  months = HISTORY_MONTHS,
): RateSeries {
  const points: RatePoint[] = rows
    .filter((r) => r.DATA_VALUE.trim() !== '')
    .map((r) => {
      const value = Number(r.DATA_VALUE);
      if (!Number.isFinite(value)) {
        throw new Error(`${cfg.key} ${r.TIME}: 숫자가 아닌 값 "${r.DATA_VALUE}"`);
      }
      // 값을 바꾸지 않는다(문자열 "4.40" → 숫자 4.4, 반올림 없음)
      return { month: ecosMonth(r.TIME), value };
    })
    .sort((a, b) => (a.month < b.month ? -1 : a.month > b.month ? 1 : 0));
  const history = points.slice(-months);
  const latest = history[history.length - 1];
  if (!latest) throw new Error(`${cfg.key}: 받은 값이 없어요`);
  return {
    key: cfg.key,
    label: cfg.label,
    stat_code: cfg.stat_code,
    item_code: cfg.item_code,
    unit: '%',
    latest,
    history,
  };
}

export function buildRatesFile(
  cfgs: readonly ConfirmedSeries[],
  rowsByKey: ReadonlyMap<string, readonly EcosRow[]>,
  generatedAt: string,
): RatesFile {
  return {
    generated_at: generatedAt,
    source: ECOS_SOURCE,
    series: cfgs.map((c) => toSeries(c, rowsByKey.get(c.key) ?? [])),
  };
}

// ── 발표치 대조 ──────────────────────────────────────────────

export const AnchorSchema = z.strictObject({
  month: z.string(),
  key: z.string(),
  label: z.string(),
  value: z.number(),
});
export type Anchor = z.infer<typeof AnchorSchema>;

export interface AnchorCheck {
  anchor: Anchor;
  actual: number | null;
  ok: boolean;
}

export function compareAnchors(file: RatesFile, anchors: readonly Anchor[]): AnchorCheck[] {
  return anchors.map((a) => {
    const s = file.series.find((x) => x.key === a.key);
    const p = s?.history.find((h) => h.month === a.month);
    const actual = p ? p.value : null;
    return { anchor: a, actual, ok: actual !== null && actual === a.value };
  });
}

/** 하나라도 다르면 코드 선택이 틀린 것 → 오류 목록 */
export function checkAnchors(file: RatesFile, anchors: readonly Anchor[]): string[] {
  return compareAnchors(file, anchors)
    .filter((c) => !c.ok)
    .map((c) =>
      c.actual === null
        ? `발표치 대조 실패: ${c.anchor.month} ${c.anchor.label}(${c.anchor.key}) 값이 시계열에 없어요`
        : `발표치 대조 실패: ${c.anchor.month} ${c.anchor.label}(${c.anchor.key}) 발표치 ${c.anchor.value} / 받은 값 ${c.actual}`,
    );
}

/** rates.json 내용 전체 검증(zod + 필수 key + 발표치) */
export function validateRatesFile(json: unknown, anchors: readonly Anchor[]): string[] {
  const parsed = RatesFileSchema.safeParse(json);
  if (!parsed.success) {
    return parsed.error.issues.map((i) => `rates.json ${i.path.join('.')}: ${i.message}`);
  }
  const errors: string[] = [];
  for (const k of REQUIRED_SERIES_KEYS) {
    if (!parsed.data.series.some((s) => s.key === k)) errors.push(`rates.json에 ${k}가 없어요`);
  }
  return [...errors, ...checkAnchors(parsed.data, anchors)];
}
