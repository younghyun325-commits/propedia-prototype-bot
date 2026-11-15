/**
 * P10 B-7 오피스텔 고지 문구 묶음. S12·S06·S11·S09가 같이 쓴다(한 곳에 정의).
 * 사실만 적는다. 겁주는 표현이나 권유 표현을 쓰지 않는다. '전용 n㎡대 오피스텔'로 쓴다.
 */
import type { OfficetelEstimatesFile } from '../data/officetel';

export const OFFICETEL_NOTE_RULES =
  '오피스텔은 취득세, 주택 수 산정, 담보대출·전세대출 조건이 아파트와 달라요. 확인하지 못해 반영하지 않았어요.';
export const OFFICETEL_NOTE_GRADE =
  '오피스텔 추정은 공시가격을 쓸 수 없어 신뢰도 최고 등급이 B예요.';
export const OFFICETEL_NOTE_INDEX = '거래가 적어 아파트 지수로 시점을 보정했어요.';
/** B-0 조건 판정에 대출을 넣지 않는다 */
export const OFFICETEL_NO_LOAN_NOTE =
  '오피스텔 담보대출 조건은 확인하지 못해 반영하지 않았어요. 실제로는 대출로 더 높은 가격도 가능할 수 있어요.';
/** S09: 고른 단지가 오피스텔일 때 */
export const OFFICETEL_S09_WARN =
  '오피스텔 대출 조건은 반영하지 않았어요. 위 계산은 아파트 기준 규칙이에요.';
export const OFFICETEL_GRADE_HEAD = '최고 B';

const p1 = (x: number) => `${(x * 100).toFixed(1)}%`;

/** 3번: 백테스트 결과에 따라. 아파트보다 크면 그 사실을 적고, 아니면 숫자만 */
export function officetelBacktestNote(
  b: OfficetelEstimatesFile['backtest'] | null | undefined,
): string | null {
  if (!b || b.median_abs_error === null) return null;
  const apt = b.apartment_median_abs_error;
  if (apt === null) return `검증 기간 오차 중앙값은 ${p1(b.median_abs_error)}예요.`;
  if (b.median_abs_error > apt)
    return `검증 기간 오차 중앙값은 ${p1(b.median_abs_error)}로 아파트(${p1(apt)})보다 큽니다.`;
  return `검증 기간 오차 중앙값은 ${p1(b.median_abs_error)}예요(아파트 ${p1(apt)}).`;
}

/** 오피스텔 고지 전체(1~4). 파일이 없으면 1·2만 */
export function officetelNotes(
  file: Pick<OfficetelEstimatesFile, 'index_basis' | 'backtest'> | null | undefined,
): string[] {
  const out = [OFFICETEL_NOTE_RULES, OFFICETEL_NOTE_GRADE];
  const bt = officetelBacktestNote(file?.backtest);
  if (bt) out.push(bt);
  if (file?.index_basis === 'apartment') out.push(OFFICETEL_NOTE_INDEX);
  return out;
}

/** 표시 이름: "전용 n㎡대 오피스텔"(n = 10㎡ 단위 내림) */
export function officetelSizeLabel(areaM2: number): string {
  return `전용 ${Math.floor(areaM2 / 10) * 10}㎡대 오피스텔`;
}

// ── P11 A-3 이름 없이 지번만 온 거래 ────────────────────────────

/** 이름 자리에 지번만 온 거래를 묶은 단지(group.ts officetelNorm이 '지번{번지}'로 만든다) */
export function isJibunOnlyName(o: { name_norm: string }): boolean {
  return /^지번[0-9-]+$/.test(o.name_norm);
}

/** 표시 이름: 지번만 있는 단지는 "이름 없음 · 지번 96", 아니면 실거래 이름 그대로 */
export function officetelDisplayName(o: { name: string; name_norm: string }): string {
  return isJibunOnlyName(o) ? `이름 없음 · 지번 ${o.name_norm.slice(2)}` : o.name;
}

/** 화면 표시 이름이 지번만 있는 단지인지(표시 이름으로 판정) */
export function isJibunOnlyDisplay(displayName: string): boolean {
  return displayName.startsWith('이름 없음 · 지번 ');
}

/** 등급과 상관없이 붙이는 안내 */
export const JIBUN_ONLY_NOTE = '단지 이름이 없는 거래를 지번으로 묶었어요';
