/**
 * A12a 리포트 화면 입력 형식. 서버(A08)가 생기면 check_requests·check_items·call_results를 읽어 이 모양으로 만든다 — 지금은 개발 픽스처만.
 * 사무소는 이름만(대표자명·전화번호 칸 없음 — 연락처 전달은 사용자·사무소 둘 다 동의할 때만, 지금은 없음).
 */
import type { PriceBasis } from '../../engine/listup/types';
import type { VerifyCall } from '../../engine/verification/level';

export interface ReportItem {
  cx_id: string;
  name: string;
  area_band: string;
  estimate: PriceBasis | null;
  /** 등록번호 → 사무소 이름 */
  brokers: Readonly<Record<string, string>>;
  calls: readonly VerifyCall[];
}

export interface ReportRequest {
  id: string;
  requested_at: string;
  /** 리포트를 만든 시각(오래됨 판정 기준) */
  now: string;
  items: readonly ReportItem[];
}
