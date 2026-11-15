/**
 * P13 S13 동네 지도로 가는 주소(순수 함수). 이 앱 안 이동이라 외부로 나가는 값은 없다.
 * URL에는 법정동 코드(bjd)와 지도 선택(sel = cx:{complex_id})만 둔다. 자산·소득·대출·보증금·활용 방식 등 사용자 입력은 넣지 않는다.
 * (P11의 외부 대시보드 링크·넘기는 정보 상자는 P13에서 없앴다.)
 */
import { getScreen } from '../screens';

export const S13_MATCH_CHIP = '조건 맞음';
export const MAP_LINK_LABEL = '지도에서 보기';

const BJD_RE = /^\d{10}$/;
const ID_RE = /^[A-Za-z0-9:._-]{1,64}$/;

/** S13 주소. bjd가 형식에 맞지 않으면 넣지 않는다. complexId가 있으면 sel=cx:{id} */
export function s13Url(o: { bjd?: string | null; complexId?: string | null } = {}): string {
  const q = new URLSearchParams();
  if (o.bjd && BJD_RE.test(o.bjd)) q.set('bjd', o.bjd);
  if (o.complexId && ID_RE.test(o.complexId)) q.set('sel', `cx:${o.complexId}`);
  const s = q.toString().replaceAll('%3A', ':');
  return `${getScreen('S13').path}${s ? `?${s}` : ''}`;
}

/** 주소의 bjd(형식이 맞을 때만) */
export function bjdFromSearch(search: string): string | null {
  const v = new URLSearchParams(search).get('bjd');
  return v && BJD_RE.test(v) ? v : null;
}
