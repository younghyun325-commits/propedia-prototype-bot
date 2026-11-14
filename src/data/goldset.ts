/**
 * 단지 매칭 골드셋(evals/goldset/complexes.yaml)의 항목 형식, YAML 쓰기, 정확도 계산. 순수 함수.
 * scripts(match:complexes, eval:matching)와 /dev/goldset 화면이 같이 쓴다.
 *
 * human_checked: true = 맞게 묶임, false = 틀림, null = 확인 전 또는 "모르겠음".
 * 정확도는 true/false인 항목만으로 계산한다.
 */
import { z } from 'zod';

export const GoldsetItemSchema = z.strictObject({
  apt_seq: z.string().min(1),
  trade_name: z.string(),
  kapt_name: z.string(),
  kapt_code: z.string().min(1),
  pnu: z.string().nullable(),
  match_method: z.string().min(1),
  trade_count: z.number().int().nonnegative(),
  human_checked: z.boolean().nullable(),
  note: z.string(),
});
export type GoldsetItem = z.infer<typeof GoldsetItemSchema>;

export const GoldsetFileSchema = z.strictObject({ items: z.array(GoldsetItemSchema) });

export const GOLDSET_HEADER = [
  '# 단지 매칭 골드셋(검수용). match:complexes가 처음 한 번 만든다(시드 20261114, 거래 수 상위 20개 포함).',
  '# P5.2에서 새로 연결된 단지를 최대 10개 더한다(이미 있는 항목은 바꾸지 않는다).',
  '# 사람이 실거래 이름과 K-apt 이름이 같은 단지인지 확인해 human_checked를 바꾼다:',
  '#   true = 맞게 묶임, false = 틀림(note에 이유), null = 확인 전·모르겠음(정확도 계산에서 뺀다).',
  '# /dev/goldset 화면(npm run dev)에서 확인하고 [YAML 내보내기]로 이 파일을 덮어써도 된다.',
  '# 확인한 값은 다시 실행해도 지워지지 않는다(--reset-goldset을 주면 새로 뽑는다).',
];

const str = (v: string) => JSON.stringify(v); // JSON 문자열은 YAML 큰따옴표 문자열로도 유효하다
const scalar = (v: string | number | boolean | null) =>
  v === null ? 'null' : typeof v === 'string' ? str(v) : String(v);

/** 항목 순서와 필드 순서를 고정해 쓴다(같은 입력이면 같은 글자) */
export function goldsetToYaml(items: readonly GoldsetItem[], header = GOLDSET_HEADER): string {
  const keys = Object.keys(GoldsetItemSchema.shape) as (keyof GoldsetItem)[];
  const lines = [...header, '', 'items:'];
  for (const it of items) {
    keys.forEach((k, i) => lines.push(`${i === 0 ? '  - ' : '    '}${k}: ${scalar(it[k])}`));
  }
  return lines.join('\n') + '\n';
}

/** 화면에서 고른 값(확인·메모)만 바꾼다. 다른 필드는 원본 그대로 */
export interface GoldsetReview {
  human_checked: boolean | null;
  note: string;
}

export function applyReviews(
  items: readonly GoldsetItem[],
  reviews: Readonly<Record<string, GoldsetReview>>,
): GoldsetItem[] {
  return items.map((it) => {
    const r = reviews[it.apt_seq];
    return r ? { ...it, human_checked: r.human_checked, note: r.note } : { ...it };
  });
}

export interface GoldsetAccuracy {
  total: number;
  checked: number;
  correct: number;
  wrong: number;
  /** 확인 0건이면 null(검수 전) */
  accuracy: number | null;
  by_method: Record<string, { checked: number; correct: number }>;
}

export function goldsetAccuracy(items: readonly GoldsetItem[]): GoldsetAccuracy {
  const checked = items.filter((i) => i.human_checked !== null);
  const correct = checked.filter((i) => i.human_checked === true).length;
  const byMethod: GoldsetAccuracy['by_method'] = {};
  for (const i of checked) {
    const m = (byMethod[i.match_method] ??= { checked: 0, correct: 0 });
    m.checked++;
    if (i.human_checked) m.correct++;
  }
  return {
    total: items.length,
    checked: checked.length,
    correct,
    wrong: checked.length - correct,
    accuracy: checked.length ? correct / checked.length : null,
    by_method: byMethod,
  };
}

// ── /dev/goldset 화면용(개발 서버가 /data/dev/goldset.json으로 제공) ──

export const GoldsetContextSchema = z.strictObject({
  apt_seq: z.string(),
  bjd_code: z.string(),
  dong_name: z.string(),
  jibun: z.string(),
  trade_build_year: z.number().int().nullable(),
  kapt_approved_on: z.string().nullable(),
  kapt_households: z.number().int().nullable(),
  recent_trades: z.array(
    z.strictObject({
      contract_date: z.string(),
      area_m2: z.number(),
      floor: z.number().int(),
      price_man: z.number(),
    }),
  ),
});
export type GoldsetContext = z.infer<typeof GoldsetContextSchema>;

export const GoldsetPageDataSchema = z.strictObject({
  generated_at: z.string(),
  items: z.array(
    z.strictObject({ item: GoldsetItemSchema, context: GoldsetContextSchema.nullable() }),
  ),
});
export type GoldsetPageData = z.infer<typeof GoldsetPageDataSchema>;
