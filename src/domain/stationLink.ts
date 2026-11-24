/**
 * P48 D129 '역 가까움' 기준(m)을 조건 링크(`#c=2.` 선택 칸)·붙여넣기·연결 코드·MCP에 싣는다. 브라우저 전용 코드 없음(서버도 씀).
 *
 * - 저장은 섹션 preferences.stationM(P47 D119 — 조건 프로필 항목이 아니라 '역 가까움'의 기준 칩). 그래서 링크 항목(entries)과 따로 다닌다.
 * - 링크 짧은 키 `sm`(바꾸지 않음) → 숫자. 없으면 받는 쪽은 그대로(앱은 지금 기준 유지, 개수 세기는 기본 500m). 형식 버전은 올리지 않는다
 *   (옛 해석기는 모르는 짧은 키를 '모르는 항목'으로 버리고 나머지를 읽는다 — tests/p48-station-link-mcp).
 * - 값이 칩 목록(300·500·700·1000)에 없으면 기본 500m로 보고 버린 목록에 한 줄("역 기준 값이 목록에 없어 500m로 봤어요").
 * - 돈 칸이 아니라 AI가 보낼 수 있다. 거리는 직선거리(걸어서 재는 거리가 아님).
 */
import { STATION_CHIPS, STATION_DEFAULT_M } from '../config/station';

/** AI·붙여넣기·MCP가 쓰는 칸 이름(섹션 경로) */
export const STATION_LINK_KEY = 'preferences.stationM';
/** 링크 짧은 키(바꾸지 않음) */
export const STATION_LINK_SHORT = 'sm';
export const STATION_LABEL = '역 가까움 기준(직선거리)';
export const STATION_OFF_LIST_TEXT = '역 기준 값이 목록에 없어 500m로 봤어요';

export interface StationRead {
  /** 받은 기준(m). 목록 밖이면 기본값 */
  stationM: number;
  /** 값이 칩 목록에 없어 기본값으로 봤음 */
  offList: boolean;
}

/** 값 하나 → 기준. 비어 있으면 null(받지 않음). 숫자·숫자 글("700", "700m")을 받는다 */
export function readStationValue(raw: unknown): StationRead | null {
  const v = raw && typeof raw === 'object' && !Array.isArray(raw) && 'value' in (raw as object) ? (raw as { value: unknown }).value : raw;
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.trim().replace(/\s*m$/i, '').replace(/,/g, '')) : NaN;
  return STATION_CHIPS.includes(n) ? { stationM: n, offList: false } : { stationM: STATION_DEFAULT_M, offList: true };
}

/** MCP get_condition_form '입지'(place) 묶음에 더하는 칸 */
export const STATION_FORM_FIELD = {
  key: STATION_LINK_KEY,
  label: STATION_LABEL,
  group: 'place' as const,
  kind: 'choice' as const,
  unit: 'm',
  options: STATION_CHIPS.map((m) => ({ value: String(m), label: `${m.toLocaleString('ko-KR')}m 안` })),
  hint: `'역 가까움'(pref.station_near)을 고를 때 역까지 기준 거리예요. 역 기준은 직선거리예요(걸어서 재는 거리가 아님). 비우면 ${STATION_DEFAULT_M}m로 봐요.`,
};
