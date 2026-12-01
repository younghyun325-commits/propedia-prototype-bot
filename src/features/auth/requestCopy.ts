/** A08-2·A08-3 확인 요청·항목 상태 이름(서버 표 check_requests·check_items의 status 값 그대로 → 화면 글) */
export interface RequestRow {
  id: string;
  status: string;
  created_at: string;
}

export const REQUEST_STATUS_LABEL: Record<string, string> = {
  submitted: '접수됨',
  paid: '결제 확인',
  in_progress: '확인 중',
  done: '확인 끝',
  refunded: '환불됨',
  cancelled: '취소됨',
};

export const ITEM_STATUS_LABEL: Record<string, string> = {
  queued: '대기',
  calling: '통화 중',
  done: '끝',
  unreachable: '연결 안 됨',
  skipped: '건너뜀',
};
