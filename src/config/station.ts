/**
 * P47 D119 "역 가까움" 기준(칩). 교육 기준 칩(config/education.ts)과 같은 방식 — 기본값은 **화면 기본값(사용자가 바꿀 수 있음)**이고
 * 규칙(rules.yaml)이 아니다. 거리는 단지 위치에서 가장 가까운 지하철역 점까지 직선거리(걸어서 재는 거리가 아님).
 * "도보 n분"·"역세권"이라고 단정하지 않는다. 분을 미터로 바꾸는 대응표를 만들지 않는다(D121).
 */
export const STATION_PREF_ID = 'station_near';
export const STATION_CHIPS: readonly number[] = [300, 500, 700, 1000];
export const STATION_DEFAULT_M = 500;

/** 칩 이름: "500m 안" */
export const stationChipLabel = (m: number): string => `${m.toLocaleString('ko-KR')}m 안`;
/** 조건 줄 칩: "역 500m" */
export const stationPrefChipText = (m: number): string => `역 ${m.toLocaleString('ko-KR')}m`;
/** 저장값 정리: 칩에 없는 값·빈 값은 기본값 */
export const normalizeStationM = (v: unknown): number => (typeof v === 'number' && STATION_CHIPS.includes(v) ? v : STATION_DEFAULT_M);

/** 화면 표기(사실 문장) */
export const STATION_NOT_WALK = '걸어서 재는 거리가 아니에요';
export const stationDistanceText = (m: number, name: string): string => `역까지 직선 ${m.toLocaleString('ko-KR')}m(${name}역)`;
/** 조건 이름 아래 한 줄 설명(단정 아님) */
export const STATION_DESCRIPTION = '흔히 말하는 역세권을 역까지 직선거리로 봐요';

/** D121 옛 저장값을 옮긴 뒤 한 번 보이는 안내 */
export const STATION_MIGRATED_NOTICE = "역 조건을 '역 가까움 500m'로 바꿨어요. 기준을 확인해 주세요.";
export const STATION_MIGRATED_ACTION = '바꾸기';
