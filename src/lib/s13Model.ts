/**
 * P13 S13 동네 지도로 가는 주소(순수 함수). 이 앱 안 이동이라 외부로 나가는 값은 없다.
 * URL에는 법정동 코드(bjd)와 지도 선택(sel = cx:{complex_id})만 둔다. 자산·소득·대출·보증금·활용 방식 등 사용자 입력은 넣지 않는다.
 * (P11의 외부 대시보드 링크·넘기는 정보 상자는 P13에서 없앴다.)
 */
import { getScreen } from '../screens';

export const S13_MATCH_CHIP = '가격·교육 조건 맞음(추정 중심)';
/** P18 B-1 '이 동' 탭 교육 숫자 이름(지도 범례도 같은 이름) */
export const S13_EDU_ONLY_LABEL = '교육 조건만 만족한 단지';
export const S13_EDU_ONLY_SUFFIX = '(가격 무관)';
export const S13_ALL_MATCH_LABEL = '가격·교육 조건을 모두 만족한 단지';
export const S13_ALL_MATCH_SUFFIX = '(추정 중심 기준)';
/**
 * P32 B-5 '이 동' 탭: "가격·교육 조건은 맞는 단지"(추정 중심 기준, S12 같은 동 행)와 초록(단지 조건 비교)은 정의가 다르다.
 * 초록은 그 부분집합(추정 범위 전체가 기준 안 + 등급 A·B + 규제·있으면 좋음까지 봄)이라 숫자가 같거나 작다.
 */
export const S13_PRICE_EDU_LABEL = '가격·교육 조건 맞음(추정 중심) 단지×평형대';
export const S13_GREEN_NOTE = '초록은 그중 추정 범위 전체·등급·규제까지 맞는 곳이에요. 위치 없는 단지도 셌어요(지도 범례는 지도에 보이는 단지만)';
/** 범례·칩 문구: 교육 조건이 있으면 '가격·교육 조건을 모두 만족한 단지', 없으면 '조건 맞음' */
export function s13MatchLegend(hasEdu: boolean): string {
  return hasEdu ? S13_ALL_MATCH_LABEL : S13_MATCH_CHIP;
}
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
