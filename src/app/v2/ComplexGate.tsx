/**
 * 옛 단지 상세 주소 `/complex/:cxId` → 새 상세 `/list?c=<url_id>&d=1`(replace — D435). DS8(D511): 옛 상세 화면 코드를 지워 늘 넘긴다.
 * id → url_id로 못 바꾸면(모양이 틀림) `/list?c=-&d=1` — 새 리스트가 "이 단지를 찾지 못했어요"를 보인다. 보기 설정 쿼리(area·section)는 넘기지 않는다.
 */
import { Navigate, useParams } from 'react-router-dom';
import { newDetailHref } from './complexGateHref';

export default function ComplexGate() {
  const { cxId = '' } = useParams();
  return <Navigate to={newDetailHref(cxId)} replace />;
}
