/**
 * A11b-3 운영 콘솔 순수 규칙: 대기열에 보일 요청 상태(기본 결제된 요청만, "미결제 포함"을 켜면 접수도), 환불 버튼 조건.
 */
export const OPS_PAID_STATUSES = ['paid', 'in_progress', 'done'] as const;

export const opsStatuses = (includeUnpaid: boolean): string[] => (includeUnpaid ? ['submitted', ...OPS_PAID_STATUSES] : [...OPS_PAID_STATUSES]);

/** 결과가 환불 대상(verifyItem refund === true)이고 아직 환불하지 않았을 때만 */
export function refundable(result: unknown): boolean {
  const r = result as { refund?: unknown; refunded?: unknown } | null;
  return !!r && r.refund === true && r.refunded !== true;
}

export const REFUND_REASON = '답을 받지 못해 환불';

export const OPS_REFUND_COPY = {
  includeUnpaid: '미결제 포함',
  refundable: '환불 가능',
  refunded: '환불됨',
  refundButton: '환불 처리',
  confirm: '이 항목 1건을 환불할까요? 되돌릴 수 없어요.',
  confirmYes: '환불',
  confirmNo: '그만두기',
  done: '환불했어요',
  failed: (code: string) => `환불하지 못했어요(${code})`,
} as const;
