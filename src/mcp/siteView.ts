/**
 * DS10 S4(D531) MCP = 사이트와 같은 원천·같은 판정 함수.
 * - 조건: 링크 항목 → 새 흐름 칸(domain/linkIntake — 사이트 가져오기와 같은 표), 돈 칸 없음(원칙) → 리스트업 엔진(listupRun)·색(toFitColor)·n/m(matchOf)·
 *   최근 실거래가(priceView) — 사이트 `/list` 카드와 같은 함수.
 * - 사실: 사이트 단지별 사실 파일(gangnam/complex-facts/<url_id>.json, buildComplexFacts 결과)에서 허용 목록만 — 공공 가격 단위값(H-67)·
 *   관리비 값(D290)·공시지가 값(D210)·확인 전 규칙 숫자·그래프 점·걷는 분(금지어)은 넣지 않는다.
 * 브라우저 코드를 쓰지 않는다(MCP 묶음에 들어감).
 */
import conditions from '../data/listup/listupConditions.json';
import { fitStatus } from '../config/colors';
import { toFitColor, type ListupColor } from '../engine/listup/color';
import { listupRun } from '../engine/listup/run';
import type { ExcludedItem, ListupConditions, ListupData, ListupItem, ListupResult } from '../engine/listup/types';
import type { ComplexMasterFile, MasterRow } from '../data/complexMaster';
import type { ComplexFactsFile, Fact } from '../engine/facts/types';
import type { LinkEntry } from '../domain/conditionLink';
import { linkEntriesToConfirmedIntake } from '../domain/linkIntake';
import { matchOf } from '../app/v2/list/listV2Model';
import { priceView } from '../app/v2/list/priceView';
import type { RegulationsFile } from '../data/regulations';

/** 사이트 색 이름(/pro 신호등 글 그대로) */
export const SITE_COLOR_LABEL: Readonly<Record<ListupColor, string>> = {
  green: fitStatus.match.label,
  blue: fitStatus.blue.label,
  yellow: fitStatus.check.label,
  red: fitStatus.outside.label,
  gray: fitStatus.noData.label,
};

export interface SiteView {
  /** 사이트 지도·카드와 같은 색(돈 없이 — MCP는 예산을 받지 않음) */
  color: ListupColor;
  color_label: string;
  /** 사이트 카드 n/m("7개 중 4개 맞아요") — 빠진 단지는 null */
  match: { met: number; total: number; text: string } | null;
  /** 빠진 단지면 이유 코드(TYPE·NO_AREA·REG·MUST 등) */
  excluded_reasons: string[];
  /** 사이트 카드 둘째·셋째 줄(최근 실거래가 · 면적·거래 달) — 거래가 없으면 null */
  recent_price: { text: string; meta: string | null; older_than_1y: boolean } | null;
}

/** 리스트업 엔진 입력(사이트와 같은 마스터·조건 표·규제, 통근 목적지 파일은 MCP 조건에 없어 비움) */
export function listupDataOf(master: ComplexMasterFile, regulations: RegulationsFile | null | undefined): ListupData {
  return { master, conditions: conditions as unknown as ListupConditions, commute: {}, regulations: regulations ?? null };
}

/** 링크 조건(돈 없음)으로 사이트 엔진 한 번 */
export function siteListup(entries: Readonly<Record<string, LinkEntry>>, data: ListupData, today: string): ListupResult {
  const fields = linkEntriesToConfirmedIntake(entries, `${today}T00:00:00.000Z`);
  return listupRun({ fields, money: null }, data, { today });
}

/** 단지 하나의 사이트 보기(엔진 결과 + 마스터 행) — 사이트 카드와 같은 함수 */
export function siteViewOf(cxId: string, r: ListupResult, row: MasterRow | undefined): SiteView | null {
  const item = r.items.find((x) => x.cx_id === cxId) as ListupItem | undefined;
  const ex = item ? undefined : (r.excluded.find((x) => x.cx_id === cxId) as ExcludedItem | undefined);
  if (!item && !ex) return null;
  const color = toFitColor((item ?? ex)!, null);
  const m = item ? matchOf(item) : null;
  const pv = priceView(row, item?.fitAreas ?? []);
  return {
    color,
    color_label: SITE_COLOR_LABEL[color],
    match: m && m.total > 0 ? { met: m.met, total: m.total, text: m.text } : null,
    excluded_reasons: ex ? ex.reasons.map((x) => x.code) : [],
    recent_price: pv.main ? { text: pv.main, meta: pv.meta, older_than_1y: pv.old } : null,
  };
}

/** 색별 개수(사이트 지도 점과 같은 셈 — 남은 단지 + 빠진 단지) */
export function siteCounts(r: ListupResult, master: ComplexMasterFile, dongCode: string | null = null): Record<ListupColor, number> {
  const out: Record<ListupColor, number> = { green: 0, blue: 0, yellow: 0, red: 0, gray: 0 };
  const bjd = dongCode ? new Map(master.complexes.map((c) => [c.cx_id, c.bjd_code])) : null;
  for (const x of [...r.items, ...r.excluded]) {
    if (bjd && bjd.get(x.cx_id) !== dongCode) continue;
    out[toFitColor(x, null)] += 1;
  }
  return out;
}

// ── 사실 파일 허용 목록(DS5 사실 — 가격 흐름·전월세·생활·교통·개발 계획·위치) ──
const ALLOW: readonly RegExp[] = [
  /^complex\.(households|approved_year|dong_count|top_floor|parking_per_household|center)$/,
  /^price\.est\.[^.]+\.(p50|range80|grade)$/,
  /^trade\.[^.]+\.(count_12m|recent\.1|range_12m|sales_36m)$/,
  /^rent\.[^.]+\.(jeonse_median|jeonse_n|recent)$/,
  /^edu\.(school\.(assigned|dist_m|zone_basis)|middle\.(nearest|dist_m)|academy\.(r500m|r1km)|library\.(nearest|dist_m))$/,
  /^transit\.station\.(nearest|line|dist_m|second|second_dist_m|beyond_2km)$/,
  /^transit\.stations\.r2km(\.count)?$/,
  /^life\./,
  /^redev\.(self|near)$/,
  /^gosi\.[^.]+\.stage$/,
  /^reg\./,
];
export interface SiteFact {
  id: string;
  value: unknown;
  unit?: string;
  as_of?: string | null;
  status: string;
  source?: string;
}
/** 사실 파일에서 허용 목록만(값·단위·기준일·상태·출처) */
export function siteFactsOf(file: ComplexFactsFile | null): SiteFact[] {
  if (!file) return [];
  return file.facts
    .filter((f: Fact) => ALLOW.some((re) => re.test(f.id)))
    .map((f: Fact) => ({ id: f.id, value: f.value, ...(f.unit ? { unit: f.unit } : {}), as_of: f.as_of ?? null, status: f.status, ...(f.source ? { source: f.source } : {}) }));
}
