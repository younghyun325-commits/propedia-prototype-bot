/**
 * 공시가격 열 배치 직접 대조(P5.3 A-2 경로 2). 순수 함수.
 *   양식: data-src/manual/official-apt-check.yaml(사람이 부동산공시가격알리미에서 조회한 값을 actual_*에 적는다)
 *   대조: 3개 모두 면적 ±0.01㎡, 가격 정확히 일치 → 확정. 하나라도 다르면 어느 열이 틀렸는지 알려 준다.
 */
import { z } from 'zod';

export const AREA_TOL_M2 = 0.01;

export const CheckEntrySchema = z.object({
  id: z.string().min(1),
  /** 읽은 파일 이름과 줄 번호(1부터). 틀렸을 때 그 줄의 다른 열을 다시 본다 */
  file: z.string().min(1),
  line: z.number().int().positive(),
  road_address: z.string(),
  jibun: z.string(),
  complex_name: z.string(),
  dong: z.string(),
  ho: z.string(),
  est_area_m2: z.number(),
  est_price_won: z.number(),
  /** 사람이 채운다 */
  actual_area_m2: z.number().nullable(),
  actual_price_won: z.number().nullable(),
});
export type CheckEntry = z.infer<typeof CheckEntrySchema>;

export const CheckFileSchema = z.object({ entries: z.array(CheckEntrySchema).min(1) });

export interface CheckColumns {
  /** 0부터 */
  area: number;
  price: number;
  areaName: string;
  priceName: string;
}

export type CheckOutcome =
  | { status: 'incomplete'; missing: string[] }
  | { status: 'confirmed' }
  | { status: 'mismatch'; problems: string[] };

const toNum = (s: string | undefined) => Number((s ?? '').replace(/,/g, '').trim());

/**
 * 대조. rowCells(entry)는 그 항목 줄의 열 값(없으면 null). 틀린 값이 다른 열에 있으면 그 열 번호를 알려 준다.
 */
export function compareCheck(
  entries: readonly CheckEntry[],
  cols: CheckColumns,
  rowCells: (e: CheckEntry) => readonly string[] | null,
): CheckOutcome {
  const missing = entries
    .filter((e) => e.actual_area_m2 === null || e.actual_price_won === null)
    .map((e) => e.id);
  if (missing.length) return { status: 'incomplete', missing };
  const problems: string[] = [];
  for (const e of entries) {
    const cells = rowCells(e);
    const where = (pred: (v: number) => boolean) =>
      cells ? cells.map((c, i) => (pred(toNum(c)) ? i + 1 : 0)).filter((i) => i > 0) : [];
    const fmt = (xs: number[]) =>
      xs.length ? `실제 값이 있는 열: ${xs.join('·')}열` : '실제 값이 어느 열에도 없음';
    if (Math.abs(e.est_area_m2 - e.actual_area_m2!) > AREA_TOL_M2) {
      problems.push(
        `${e.id} ${e.complex_name} ${e.dong} ${e.ho}: 전용면적 열(${cols.areaName}, ${cols.area + 1}열) 값 ${e.est_area_m2} ≠ 실제 ${e.actual_area_m2} — ${fmt(where((v) => Math.abs(v - e.actual_area_m2!) <= AREA_TOL_M2))}`,
      );
    }
    if (e.est_price_won !== e.actual_price_won) {
      problems.push(
        `${e.id} ${e.complex_name} ${e.dong} ${e.ho}: 공시가격 열(${cols.priceName}, ${cols.price + 1}열) 값 ${e.est_price_won} ≠ 실제 ${e.actual_price_won} — ${fmt(where((v) => v === e.actual_price_won))}`,
      );
    }
  }
  return problems.length ? { status: 'mismatch', problems } : { status: 'confirmed' };
}

/** 레이아웃 YAML 글에서 confirmed·confirmed_by·checked_source·checked_on만 바꾼다(주석 유지) */
export function confirmLayoutText(text: string, checkedSource: string, checkedOn: string): string {
  let out = text.replace(/^confirmed:\s*\S+.*$/m, 'confirmed: true');
  out = /^confirmed_by:/m.test(out)
    ? out.replace(/^confirmed_by:.*$/m, "confirmed_by: 'manual_check'")
    : out.replace(/^confirmed: true$/m, "confirmed: true\nconfirmed_by: 'manual_check'");
  out = out.replace(
    /^checked_source:.*$/m,
    `checked_source: '${checkedSource.replace(/'/g, "''")}'`,
  );
  out = out.replace(/^checked_on:.*$/m, `checked_on: '${checkedOn}'`);
  return out;
}

/** 양식 YAML 글(맨 위 안내 + 항목) */
export function checkFileText(entries: readonly CheckEntry[]): string {
  const head = [
    '# 부동산공시가격알리미(www.realtyprice.kr)에서 2026년 공동주택 공시가격을 조회해 적어 주세요.',
    '# 각 항목의 단지·동·호를 찾아 actual_area_m2(전용면적 ㎡)와 actual_price_won(공시가격, 원)을 채웁니다.',
    '# est_* 값은 추정 열 배치(data-src/official-apt-layout.yaml)로 읽은 값입니다. 보고 베끼지 말고 사이트 값을 적어 주세요.',
    '# 다 채운 뒤 npm run confirm:official → 3개 모두 일치(면적 ±0.01㎡, 가격 정확히 일치)하면 열 배치를 확정합니다.',
    '',
    'entries:',
  ];
  const s = (v: string) => JSON.stringify(v);
  const lines = entries.flatMap((e) => [
    `  - id: ${s(e.id)}`,
    `    file: ${s(e.file)}`,
    `    line: ${e.line}`,
    `    road_address: ${s(e.road_address)}`,
    `    jibun: ${s(e.jibun)}`,
    `    complex_name: ${s(e.complex_name)}`,
    `    dong: ${s(e.dong)}`,
    `    ho: ${s(e.ho)}`,
    `    est_area_m2: ${e.est_area_m2}`,
    `    est_price_won: ${e.est_price_won}`,
    `    actual_area_m2: ${e.actual_area_m2 ?? 'null'}`,
    `    actual_price_won: ${e.actual_price_won ?? 'null'}`,
  ]);
  return [...head, ...lines].join('\n') + '\n';
}
