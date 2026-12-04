/**
 * DS9 R1 새 지도 색·멀리 보기 규칙(순수 — 지도 코드 ListMap과 시험이 같이 씀).
 *  - 색 = 신호등 5색(초록 내 돈으로 맞음 · 파랑 대출을 더하면 맞음 · 노랑 확인 필요 · 빨강 조건 밖 · 회색 판단할 자료 없음).
 *    판정은 한 함수 engine/listup/color.ts toFitColor(빠진 단지 = 빨강), 색 값은 /pro와 같은 config/colors.ts fitStatus.
 *  - 가까이(줌 15 이상): 단지 경계에 같은 색 테두리 + /pro 무늬, 경계 가운데에 같은 색 글씨로 가격대("12억대"·"9.5억"), 1~3년 전 거래면 연한 글씨, 가격이 없으면 글씨 없음.
 *  - 멀리(줌 15 미만): 초록·파랑만 점(묶지 않음). 빨강·노랑·회색은 안 그림 — 고른 단지와 범례 스위치(안 맞는 · 판단 못 한)만 예외(v5.2 D168).
 *  - 동마다 유리 상자 `● 초록 n ● 파랑 n ● 노랑 n`(셋 다 0이면 없음, 파랑 칸은 대출 더해 보기를 켰을 때만 — v5.2 D166·D167).
 * 점수·순위가 아니라 판정 기준을 그대로 보여 주는 분류다.
 */
import { createContext } from 'react';
import { ageStatus, fitStatus } from '../../../config/colors';
import { classOfYears, yearsSince, type AgeThresholds } from '../../../engine/age';
import { toFitColor, type ListupColor } from '../../../engine/listup/color';
import type { ExcludedItem, ListupItem, ListupMoney } from '../../../engine/listup/types';
import type { MasterRow } from '../../../data/complexMaster';
import { cardTrade } from './priceView';

/** 색 값(/pro 신호등과 같은 상수) */
export const FIT_HEX: Readonly<Record<ListupColor, string>> = {
  green: fitStatus.match.fill,
  blue: fitStatus.blue.fill,
  yellow: fitStatus.check.fill,
  red: fitStatus.outside.fill,
  gray: fitStatus.noData.fill,
};
/** 색 이름(읽기 프로그램·범례 — /pro와 같은 말) */
export const FIT_LABEL: Readonly<Record<ListupColor, string>> = {
  green: fitStatus.match.label,
  blue: fitStatus.blue.label,
  yellow: fitStatus.check.label,
  red: fitStatus.outside.label,
  gray: fitStatus.noData.label,
};
/** 카드·상세의 색 점에 쓰는 돈 구간(브라우저 안에서만 — 화면 밖으로 나가지 않음). 없으면 노랑/회색 판정 그대로 */
export const FitMoneyContext = createContext<ListupMoney | null>(null);
/** 노랑 글씨는 흰 지도 위에서 흐려 진한 노랑으로(테두리·무늬는 FIT_HEX 그대로) */
export const FIT_TEXT_HEX: Readonly<Record<ListupColor, string>> = { ...FIT_HEX, yellow: '#a36a00', gray: '#5b6270' };

// ── DS10 S5(D532) 색 기준 "건물 나이"(/pro P34 색 그대로 — 갈색 3단계 + 날짜 없음 회색) ──
export type AgeColor = 'age-young' | 'age-remodel' | 'age-rebuild' | 'age-unknown';
export type PinColor = ListupColor | AgeColor;
export const AGE_COLORS: readonly AgeColor[] = ['age-young', 'age-remodel', 'age-rebuild', 'age-unknown'];
export const AGE_HEX: Readonly<Record<AgeColor, string>> = {
  'age-young': ageStatus.young.fill,
  'age-remodel': ageStatus.remodel.fill,
  'age-rebuild': ageStatus.rebuild.fill,
  'age-unknown': ageStatus.unknown.fill,
};
/** 지도 그림·식이 쓰는 색 값(신호등 5색 + 나이 4색) */
export const PIN_HEX: Readonly<Record<PinColor, string>> = { ...FIT_HEX, ...AGE_HEX };
export const PIN_TEXT_HEX: Readonly<Record<PinColor, string>> = { ...FIT_TEXT_HEX, ...AGE_HEX };
export const isFitColor = (c: string): c is ListupColor => c in FIT_HEX;

/**
 * 색 기준·준공 연차를 점에 입힌다(판정은 그대로 — 색만 바꿔 보여 줌). 나이 구분은 /pro engine/age.ts classOfYears와 같은 함수,
 * 연한(리모델링·재건축)은 rules.yaml 규칙 값(확인 전). 규칙을 아직 못 읽었으면(th null) 모두 '준공 날짜 없음' 색으로 둔다(짐작하지 않음).
 */
export function styledPins(
  fc: { type: 'FeatureCollection'; features: FitPinFeature[] },
  mode: 'fit' | 'age',
  badge: boolean,
  th: AgeThresholds | null,
): { type: 'FeatureCollection'; features: FitPinFeature[] } {
  if (mode === 'fit' && !badge) return fc;
  return {
    type: 'FeatureCollection',
    features: fc.features.map((f) => {
      const p = f.properties;
      const yrs = p.yrs < 0 ? null : p.yrs;
      const color: PinColor = mode === 'age' ? (`age-${th ? classOfYears(yrs, th) : 'unknown'}` as AgeColor) : p.color;
      const band = badge && yrs !== null ? (p.band ? `${p.band} · ${yrs}년` : `${yrs}년`) : p.band;
      return { ...f, properties: { ...p, color, band } };
    }),
  };
}

/** 가까이 보기(경계·가격 글씨)가 시작되는 줌 */
export const NEAR_ZOOM = 15;

/** 가격대 글 — 10억 이상은 "n억대", 10억 미만은 소수 1자리 "9.5억"(만 원 단위 입력) */
export function priceBandText(man: number): string {
  if (!Number.isFinite(man) || man <= 0) return '';
  if (man >= 100000) return `${Math.floor(man / 10000)}억대`;
  return `${(Math.floor(man / 1000) / 10).toFixed(1)}억`;
}

export interface FitPinProps {
  cx: string;
  url: string;
  /** 신호등 5색(색 기준 '건물 나이'면 styledPins가 나이 4색으로 바꿈) */
  color: PinColor;
  /** DS10 S5 준공 후 햇수(자료 기준일 기준, 모르면 −1) */
  yrs: number;
  /** 가격대 글(없으면 '') */
  band: string;
  /** 1 = 최근 1년 거래가 없고 1~3년 전 거래로 정한 가격(연한 글씨) */
  old: 0 | 1;
  /** 1 = 토지거래허가 대상(규제 레이어가 켜져 있으면 테두리) */
  reg: 0 | 1;
  /** 법정동 코드(동 유리 상자) — 없으면 '' */
  bjd: string;
  /** DS12-C C3(D601) 맞는 조건 비율(0~100, n/m) — 가격 글씨가 겹치면 높은 쪽이 남음. 빠진 단지는 0 */
  rk?: number;
}
export interface FitPinFeature {
  type: 'Feature';
  properties: FitPinProps;
  geometry: { type: 'Point'; coordinates: [number, number] };
}

/** 단지 하나의 가격대(고른 평형 → 최근 1년 → 1~3년 전) */
export function bandOf(row: MasterRow | undefined, prefer: readonly string[] = []): { band: string; old: 0 | 1 } {
  const t = cardTrade(row, prefer);
  if (!t) return { band: '', old: 0 };
  return { band: priceBandText(t.p), old: t.ago !== undefined ? 1 : 0 };
}

/** 지도 점 목록(남은 단지 + 빠진 단지, 위치 없는 단지는 목록에만) — 색은 toFitColor 한 함수 */
export function fitPinFeatures(
  items: readonly ListupItem[],
  excluded: readonly ExcludedItem[],
  rows: ReadonlyMap<string, MasterRow>,
  money: ListupMoney | null,
  regOf: (row: MasterRow) => boolean,
  asOf = '',
): { type: 'FeatureCollection'; features: FitPinFeature[] } {
  const features: FitPinFeature[] = [];
  const add = (x: ListupItem | ExcludedItem, prefer: readonly string[], rk = 0) => {
    const row = rows.get(x.cx_id);
    if (!row?.center) return;
    const { band, old } = bandOf(row, prefer);
    const yrs = asOf ? (yearsSince(row.approved_date ?? null, null, asOf).years ?? -1) : -1;
    features.push({
      type: 'Feature',
      properties: { cx: x.cx_id, url: x.url_id, color: toFitColor(x, money), yrs, band, old, reg: regOf(row) ? 1 : 0, bjd: row.bjd_code ?? '', rk },
      geometry: { type: 'Point', coordinates: [row.center.lng, row.center.lat] },
    });
  };
  for (const it of items) add(it, it.fitAreas, Math.round((100 * it.metCount) / (it.metCount + it.unmetCount + it.unknownCount || 1)));
  for (const ex of excluded) add(ex, []);
  return { type: 'FeatureCollection', features };
}

export interface FarSwitches {
  /** 멀리서도 안 맞는(빨강) 단지 보기 */
  farRed: boolean;
  /** 멀리서도 판단 못 한(회색) 단지 보기 */
  farGray: boolean;
}

/** 멀리(줌 15 미만) 보일지 — 초록·파랑은 늘, 빨강·회색은 스위치, 노랑은 안 보임, 고른 단지는 늘 */
export function farVisible(color: PinColor, sw: FarSwitches, selected: boolean): boolean {
  if (selected) return true;
  if (color === 'green' || color === 'blue') return true;
  if (color === 'red') return sw.farRed;
  if (color === 'gray') return sw.farGray;
  return false;
}

/** MapLibre 필터(멀리 보이는 점) — farVisible과 같은 규칙 */
export function farFilter(sw: FarSwitches, selectedCx: string | null, ageMode = false): unknown[] {
  // DS10 S5: 색 기준 '건물 나이'면 멀리서도 모든 단지 점(나이는 조건 판정이 아니어서 숨길 까닭이 없음)
  if (ageMode) return ['in', ['get', 'color'], ['literal', [...AGE_COLORS]]];
  const colors = ['green', 'blue', ...(sw.farRed ? ['red'] : []), ...(sw.farGray ? ['gray'] : [])];
  const byColor = ['in', ['get', 'color'], ['literal', colors]];
  return selectedCx ? ['any', byColor, ['==', ['get', 'cx'], selectedCx]] : byColor;
}

export interface DongBox {
  bjd: string;
  green: number;
  blue: number;
  yellow: number;
  /** 동 안 단지 점들의 평균 자리(상자 위치) */
  lng: number;
  lat: number;
}

/** 동 유리 상자 — 동마다 초록·파랑·노랑 수(셋 다 0이면 빼고), 파랑 칸이 없으면(blueOn false) 파랑을 셈에서 뺀다 */
export function dongBoxes(features: readonly FitPinFeature[], blueOn: boolean): DongBox[] {
  const by = new Map<string, { g: number; b: number; y: number; x: number; yy: number; n: number }>();
  for (const f of features) {
    const k = f.properties.bjd;
    if (!k) continue;
    const s = by.get(k) ?? { g: 0, b: 0, y: 0, x: 0, yy: 0, n: 0 };
    const c = f.properties.color;
    if (c === 'green') s.g += 1;
    else if (c === 'blue' && blueOn) s.b += 1;
    else if (c === 'yellow') s.y += 1;
    s.x += f.geometry.coordinates[0];
    s.yy += f.geometry.coordinates[1];
    s.n += 1;
    by.set(k, s);
  }
  const out: DongBox[] = [];
  for (const [bjd, s] of by) if (s.g + s.b + s.y > 0) out.push({ bjd, green: s.g, blue: s.b, yellow: s.y, lng: s.x / s.n, lat: s.yy / s.n });
  return out.sort((a, b) => (a.bjd < b.bjd ? -1 : 1));
}

/** 동 상자 그림 이름(캔버스로 그려 등록 — 스타일에 글꼴이 없어서, P52 D167과 같은 방식) */
export const dongBoxImageId = (b: DongBox, blueOn: boolean): string => `dbox|${b.green}|${blueOn ? b.blue : -1}|${b.yellow}`;
/** 가격 글씨 그림 이름 */
/** 가격 글씨 그림 이름 — 마지막 칸은 규제 레이어를 켰을 때만 그 단지의 허가 대상 여부(빨간 테두리) */
export const bandImageId = (p: Pick<FitPinProps, 'band' | 'color' | 'old' | 'reg'>, regOn = false): string => `band|${p.band}|${p.color}|${p.old}|${regOn ? p.reg : 0}`;
