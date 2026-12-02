/**
 * DS7-4 옛 단지 상세 주소 `/complex/:cxId` → 새 상세 `/list?c=<url_id>&d=1`(replace — D435). 새 리스트(ui.v2 `/list`)가 꺼져 있거나
 * 개발 모드 `?ui=v1`이면 옛 상세(ComplexPage)를 그대로 그린다(옛 코드는 지우지 않고 연결만 끊음 — 지우기는 DS8).
 * id → url_id로 못 바꾸면(모양이 틀림) `/list?c=-&d=1` — 새 리스트가 "이 단지를 찾지 못했어요"를 보인다. 보기 설정 쿼리(area·section)는 넘기지 않는다.
 */
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { isUiV2 } from '../../ui/uiV2';
import { fromUrlId, toUrlId } from '../../domain/complexId';
import ComplexPage from '../complex/ComplexPage';

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;

/** 순수: 옛 주소 id → 새 상세 주소 */
export function newDetailHref(param: string): string {
  const cx = fromUrlId(param);
  const u = ID_RE.test(cx) ? toUrlId(cx) : null;
  return `/list?c=${encodeURIComponent(u ?? '-')}&d=1`;
}

export default function ComplexGate() {
  const { cxId = '' } = useParams();
  const loc = useLocation();
  if (!isUiV2('/list', loc.search)) return <ComplexPage />;
  return <Navigate to={newDetailHref(cxId)} replace />;
}
