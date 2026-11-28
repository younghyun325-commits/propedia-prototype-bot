/**
 * P63-0 D242 조감도·평면도 기록의 영현 확인 규칙 한 곳(scripts/future/validate.ts·scripts/media/floorplans.ts 공용).
 * Claude가 넣은 기록(added_by: claude)은 처음에 confirmed: false(등록 도우미도 늘 false). 영현이 링크를 열어 확인하면
 * confirmed: true + confirmed_by: 영현 + checked_on: YYYY-MM-DD(오늘 이후 날짜는 실패)를 함께 적는다.
 * 주소가 허용 공식 도메인 안이어야 한다는 규칙은 그대로(claudeDomainOk — 호출하는 쪽이 본다).
 * 영현이 직접 넣은 옛 기록(added_by: younghyun, confirmed 기본 true)은 넣은 사람이 곧 확인한 사람이라 두 칸을 요구하지 않는다.
 */
export const CONFIRMER = '영현';

export const CONFIRM_MESSAGE = '영현이 확인했으면 `confirmed_by`와 `checked_on`을 함께 적어 주세요';

export interface ConfirmFields {
  added_by: string;
  confirmed: boolean;
  confirmed_by?: string | null;
  checked_on?: string | null;
}

export function confirmationErrors(label: string, r: ConfirmFields, today: string): string[] {
  const out: string[] = [];
  const hasBy = r.confirmed_by !== undefined && r.confirmed_by !== null;
  const hasOn = r.checked_on !== undefined && r.checked_on !== null;
  if (r.confirmed && r.added_by === 'claude') {
    if (r.confirmed_by !== CONFIRMER || !hasOn) out.push(`${label}: ${CONFIRM_MESSAGE}`);
  }
  if (!r.confirmed && (hasBy || hasOn)) out.push(`${label}: confirmed: false인데 confirmed_by·checked_on이 있어요(확인했으면 confirmed: true)`);
  if (hasBy && r.confirmed_by !== CONFIRMER) out.push(`${label}: confirmed_by는 "${CONFIRMER}"만 쓸 수 있어요`);
  if (hasOn && r.checked_on! > today) out.push(`${label}: checked_on ${r.checked_on}이 오늘(${today})보다 뒤예요`);
  return out;
}
