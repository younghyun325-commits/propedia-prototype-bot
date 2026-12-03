/**
 * DS5-5 새 상세 "근처 중개사무소" 전용 tel: 링크 값(zod 없음). src/data/brokers.ts `telHref`와 **같은 규칙**이다 —
 * 그 파일을 가져오면 형식 검사 묶음(zod)이 펼침 덩어리에 들어오고, 둘이 한 파일을 나눠 쓰면 공용 조각이 생겨 첫 화면 미리 받기 목록이 늘어
 * (D507) 새 화면만 쓰는 복사본을 둔다. 결과가 같음을 tests/ds5-5/detail-brokers-ai가 확인한다.
 */
export function telHref(phone: string | null): string | null {
  if (!phone) return null;
  const m = /(?:0\d{1,2}-?)?\d{3,4}-?\d{4}/.exec(phone);
  return m ? `tel:${m[0].replace(/-/g, '')}` : null;
}
