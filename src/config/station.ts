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

// ── P62 D236 역까지 걷는 시간(단지 카드 한 줄 · MCP facts_for_ai.transit) ──
/**
 * 걷는 속도(분당 m) — 저장소에 기존 값이 없어 지시 값 80을 쓴다(규제 값이 아니라 표시 규칙 상수). 우회 계수는 곱하지 않는다(D236).
 * 걷는 시간 = 직선거리 ÷ 속도를 올림한 분. 판정·충족률·목적별 순서에는 쓰지 않는다(D171·D221) — "역 가까움" 칩은 그대로 거리로 판정.
 */
export const WALK_M_PER_MIN = 80;
/** 이보다 멀면 "가까운 역 2 km 밖"으로만 쓴다 */
export const TRANSIT_MAX_M = 2000;
/** 가까운 역 최대 몇 곳(서로 다른 역) */
export const TRANSIT_MAX_STATIONS = 2;
export const walkMinutes = (m: number): number => Math.max(1, Math.ceil(m / WALK_M_PER_MIN));
export const TRANSIT_COPY = {
  title: '가까운 역',
  /** 한 줄: "대치역 · 직선 420m · 걸어서 약 6분(직선 기준)" — 역 이름은 고유명사(글자 예산 밖) */
  distance: (m: number) => `직선 ${m.toLocaleString('ko-KR')}m`,
  minutes: (min: number) => `걸어서 약 ${min}분(직선 기준)`,
  /** 카드 글자 예산 7단계 줄임 머리(거리 숫자 빼고 짧게 — 펼친 곳은 위 두 글 그대로) */
  minutesShort: (min: number) => `약 ${min}분(직선)`,
  beyond: '가까운 역 2 km 밖',
  secondBeyond: '다른 역은 2 km 밖이에요.',
  note: '직선 거리로 어림한 시간이에요. 실제 걷는 길은 더 멀 수 있어요.',
  noLocation: '위치 확인 전',
  loading: '불러오는 중',
  failed: '자료를 불러오지 못했어요',
  lineLabel: (line: string) => `노선 ${line}`,
} as const;

/** D121 옛 저장값을 옮긴 뒤 한 번 보이는 안내 */
export const STATION_MIGRATED_NOTICE = "역 조건을 '역 가까움 500m'로 바꿨어요. 기준을 확인해 주세요.";
export const STATION_MIGRATED_ACTION = '바꾸기';
