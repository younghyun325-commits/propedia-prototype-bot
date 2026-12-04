/**
 * DS12-B B1(D589) 목록 5개씩 페이지 — 순수 규칙(화면 ListBody·동별·개발 계획이 같이 씀). 펼침·페이지 번호는 저장하지 않는다.
 */
export const PAGE_SIZE = 5;
/** 페이지 단추 칸 수(넘으면 앞뒤를 … 로) */
export const PAGE_SLOTS = 7;

export const pageCount = (n: number, size = PAGE_SIZE): number => Math.max(1, Math.ceil(n / size));

/** 보일 페이지 번호(1부터) — 7개 이하면 모두, 넘으면 1 · … · 지금 앞뒤 · … · 끝(늘 7칸) */
export function pageWindow(total: number, cur: number): (number | '…')[] {
  if (total <= PAGE_SLOTS) return Array.from({ length: total }, (_, i) => i + 1);
  const c = Math.min(Math.max(cur, 1), total);
  if (c <= 4) return [1, 2, 3, 4, 5, '…', total];
  if (c >= total - 3) return [1, '…', total - 4, total - 3, total - 2, total - 1, total];
  return [1, '…', c - 1, c, c + 1, '…', total];
}

/** 그 줄이 있는 페이지(1부터, 없으면 null) */
export function pageOf(index: number, size = PAGE_SIZE): number | null {
  return index < 0 ? null : Math.floor(index / size) + 1;
}

export type GroupId = 'fit' | 'over' | 'unknown';
/** 처음 펼칠 묶음: ①(예산에 맞음)만, ①이 0곳이면 ②(예산을 넘음) — 그것도 0이면 ③ */
export function initialOpenGroup(counts: Record<GroupId, number>): GroupId {
  if (counts.fit > 0) return 'fit';
  if (counts.over > 0) return 'over';
  return counts.unknown > 0 ? 'unknown' : 'fit';
}
