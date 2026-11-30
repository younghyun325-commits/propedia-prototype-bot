/** A01 E-3 하단 탭 '확인 결과'(`/report`) — 목록 자리. 지금은 빈 화면 */
import Placeholder from '../shell/Placeholder';
import { PAGE_TITLES, REPORT_LIST_EMPTY } from '../copy';

export default function ReportListPage() {
  return <Placeholder title={PAGE_TITLES.reportList} line={REPORT_LIST_EMPTY} />;
}
