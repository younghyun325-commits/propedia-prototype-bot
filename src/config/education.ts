/**
 * P17 B-3 교육 항목과 고를 수 있는 기준(칩). 기본값은 **화면 기본값(사용자가 바꿀 수 있음)**이다 — 규칙(rules.yaml)이 아니다.
 * "도보권 = n m" 같은 단정을 하지 않는다. 거리는 단지 위치에서의 직선거리(걸어서 재는 거리가 아님).
 * 키는 P12 preferences.education id 그대로(저장값 호환).
 */
export const EDU_KEYS = [
  'elementary',
  'elementary_walk',
  'middle_walk',
  'academy',
  'library',
  'childcare',
] as const;
export type EduKey = (typeof EDU_KEYS)[number];

export interface EduItemDef {
  key: EduKey;
  label: string;
  /** 'm' 거리 기준(이내), 'count' 개수 기준(이상) */
  unit: 'm' | 'count';
  chips: readonly number[];
  /** 화면 기본값 */
  defaultThreshold: number;
  /** 칩 아래 판정 설명(기준 n을 넣어 만든다) */
  short: string;
}

export const EDU_ITEMS: readonly EduItemDef[] = [
  {
    key: 'elementary',
    label: '초품아',
    unit: 'm',
    chips: [200, 300, 400],
    defaultThreshold: 300,
    short: '초품아',
  },
  {
    key: 'elementary_walk',
    label: '초등학교 가까움',
    unit: 'm',
    chips: [300, 500, 800, 1000],
    defaultThreshold: 500,
    short: '초등학교',
  },
  {
    key: 'middle_walk',
    label: '중학교 가까움',
    unit: 'm',
    chips: [500, 800, 1000, 1500],
    defaultThreshold: 800,
    short: '중학교',
  },
  {
    key: 'academy',
    label: '학원가 가까움',
    unit: 'count',
    chips: [30, 50, 100, 200],
    defaultThreshold: 100,
    short: '학원',
  },
  {
    key: 'library',
    label: '도서관 가까움',
    unit: 'm',
    chips: [500, 800, 1000],
    defaultThreshold: 800,
    short: '도서관',
  },
  {
    key: 'childcare',
    label: '어린이집·유치원 가까움',
    unit: 'm',
    chips: [300, 500, 800],
    defaultThreshold: 500,
    short: '어린이집·유치원',
  },
];

export const eduItem = (k: EduKey): EduItemDef => EDU_ITEMS.find((i) => i.key === k)!;
export const isEduKey = (k: unknown): k is EduKey =>
  typeof k === 'string' && (EDU_KEYS as readonly string[]).includes(k);

/** 저장 형식 */
export interface EduPref {
  key: EduKey;
  threshold: number;
}

export const DEFAULT_EDU_NOTE = '기본값은 화면 기본값이에요(바꿀 수 있어요)';
export const STRAIGHT_LINE_NOTE = '직선거리 기준';
/** 거리 문구: "직선거리 300m 이내(걸어서 재는 거리가 아니에요)" */
export const straightLineText = (m: number) =>
  `직선거리 ${m.toLocaleString('ko-KR')}m 이내(걸어서 재는 거리가 아니에요)`;
export const ZONE_REF_NOTE = '실제 배정은 교육지원청에 확인해야 해요';

/** 칩 이름: 300m / 100곳 */
export function thresholdLabel(def: EduItemDef, t: number): string {
  return def.unit === 'm' ? `${t.toLocaleString('ko-KR')}m` : `${t.toLocaleString('ko-KR')}곳`;
}

/** 조건 줄 칩: "초품아 300m", "학원 100곳" */
export function prefChipText(p: EduPref): string {
  const d = eduItem(p.key);
  return `${d.short} ${thresholdLabel(d, p.threshold)}`;
}

/** 한 단계 넓히기: 거리는 더 먼 칩, 개수는 더 적은 칩. 더 없으면 null */
export function widerThreshold(p: EduPref): number | null {
  const d = eduItem(p.key);
  const chips = [...d.chips].sort((a, b) => a - b);
  if (d.unit === 'm') return chips.find((c) => c > p.threshold) ?? null;
  return [...chips].reverse().find((c) => c < p.threshold) ?? null;
}

/** 저장값 정리: 옛 문자열 배열(P12) → 기본 기준, 알 수 없는 키·중복 제거, 칩에 없는 기준은 기본값 */
export function normalizeEduPrefs(raw: unknown): EduPref[] {
  if (!Array.isArray(raw)) return [];
  const out: EduPref[] = [];
  for (const x of raw) {
    const key = typeof x === 'string' ? x : (x as { key?: unknown } | null)?.key;
    if (!isEduKey(key) || out.some((o) => o.key === key)) continue;
    const def = eduItem(key);
    const t = typeof x === 'object' && x ? (x as { threshold?: unknown }).threshold : undefined;
    out.push({
      key,
      threshold: typeof t === 'number' && def.chips.includes(t) ? t : def.defaultThreshold,
    });
  }
  return out;
}
