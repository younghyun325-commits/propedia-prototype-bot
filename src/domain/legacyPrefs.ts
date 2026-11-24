/**
 * P47 D121 옛 선호 조건 id 옮기기 한 곳. '초역세권(5분)'(station_5min)·'역세권(10분)'(station_10min) → '역 가까움'(station_near, 기준 500m).
 * 저장값(persist v14)·조건 링크(#c=, 옛 짧은 키 pstation_5min·pstation_10min 포함)·붙여넣기·연결 코드·MCP(build_condition_link·send_conditions)가
 * 모두 이 함수를 쓴다(거부하지 않음). '꼭'/'있으면 좋음'은 그대로, 둘 다 오면 더 강한 쪽('꼭'). 분을 미터로 바꾸는 대응표는 없다.
 * 브라우저 전용 코드·엔진을 가져오지 않는다(store·서버 묶음이 같이 씀).
 */
export const LEGACY_PREF_IDS: Readonly<Record<string, string>> = { station_5min: 'station_near', station_10min: 'station_near' };

/** 선호 id → 지금 id */
export const currentPrefId = (id: string): string => LEGACY_PREF_IDS[id] ?? id;
/** 조건 키('pref.<id>') → 지금 키. 선호 조건이 아니면 그대로 */
export function currentPrefKey(key: string): string {
  if (!key.startsWith('pref.')) return key;
  const id = key.slice(5);
  return LEGACY_PREF_IDS[id] ? `pref.${LEGACY_PREF_IDS[id]}` : key;
}
export const isLegacyPrefKey = (key: string): boolean => key.startsWith('pref.') && !!LEGACY_PREF_IDS[key.slice(5)];

/** 선호 값({selected, level})의 세기: 고름·꼭 > 고름·있으면 좋음 > 안 고름 */
function strength(v: unknown): number {
  if (!v || typeof v !== 'object') return 0;
  const x = v as { selected?: unknown; level?: unknown };
  if (x.selected !== true) return 0;
  return x.level === 'nice' ? 1 : 2;
}

/** 같은 키에 두 값이 오면 더 강한 쪽(같으면 먼저 온 쪽) */
export function strongerPrefEntry<T extends { value: unknown }>(a: T | undefined, b: T): T {
  if (!a) return b;
  return strength(b.value) > strength(a.value) ? b : a;
}
