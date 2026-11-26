/**
 * 쓰면 안 되는 말 검사(CLAUDE.md 원칙 4, P6 C, P6.1 A-6, P7 C). 순수 함수.
 *
 * 범위: 화면 문구(컴포넌트 문자열·문구 상수)와 결과 파일의 설명 필드(reasons·notes·warnings 등)에만 적용한다.
 * 고유명사 필드(단지명·법정동명·도로명·지번 주소·상품명·은행명·출처 제목)는 허용 목록이라 검사하지 않는다.
 * 예: 단지 이름에 '추천'이 들어 있어도 빌드는 통과하고, reasons에 '추천'이 있으면 실패한다.
 */
import { PROPER_NOUN_FIELDS, stripAllowedNouns } from '../config/wordingAllowlist';
import { MONEY_TERM_FORBIDDEN } from '../config/glossary';

/** 화면·설명에 쓰면 안 되는 말 */
export const FORBIDDEN_WORDS = [
  '적정가',
  '감정가',
  '평가액',
  '추천',
  '저평가',
  '고평가',
  '유망',
  '유리',
  '불리',
  '사세요',
  '사야',
  '보장',
  '확실',
  // P8: 계획·사업 고시를 보여 주는 화면(S12)
  '호재',
  '수혜',
  '살 만한',
  // P9: 받는 보증금(전세·월세를 놓고 사는 경우) — "전세를 놓고 사는 경우"로 쓴다
  '갭투자',
  '효율적',
  // P10: 오피스텔 — '전용 n㎡대 오피스텔'로 쓴다
  '아파텔',
  // P12: 전월세 기준치(S01)·동네 전월세 범위 — 숫자와 건수만, 가격 판단 문구 없이
  '적당',
  '싸다',
  '비싸다',
  // P15: 자금 구성 도우미(대출 액수별 비교) — 행에 판단 표시를 붙이지 않는다
  '안전',
  '무리',
  // P16: 주가지수 비교 기준 — 과거 연평균은 앞으로의 수익이 아니다
  '우량주',
  '수익 보장',
  '더 낫다',
  // P17: 교육 인프라 — 숫자(직선거리·개수)와 이름만
  '학군 좋은',
  '명문',
  '선호 학군',
  '교육 특구',
  // P18: 중개사무소·통화 준비 — 사무소에 점수·순위를 매기지 않고, 협상 요령을 넣지 않는다
  '추천 중개사',
  '우수',
  '최저 수수료',
  '협상 팁',
  // P24 B-1: '내 돈'은 현금·자기자본·필요한 내 돈 세 이름만(config/glossary.ts)
  ...MONEY_TERM_FORBIDDEN,
  // P29 I(계획서 1장): 신호등은 평가가 아니라 "내가 고른 조건과 비교한 분류"
  '부적합',
  '추천 단지',
  // P32 I: '적합'도 금지(화면·결과 파일에 '적합성'을 포함해 쓰인 곳이 없음을 확인, 2026-11-20). 신호등 화면 말은 lib/fitView 4가지만
  '적합',
  // P34 E-1: 건물 나이는 사실(준공 n년·연한)만. 사업 가능 여부·가치 해석 금지
  '재건축 가능',
  '재건축 확정',
  '투자 가치',
] as const;

/**
 * P15 자금 구성 도우미·S10·S11 문구에만 더 거는 말. '적정'은 계획·사업 고시 원문 인용("적정한 높이")에 나와
 * 전체 목록에는 '적정가'만 두고, 대출 액수 비교 화면 문구에서는 '적정' 자체를 막는다.
 */
export const FUNDING_MIX_FORBIDDEN_WORDS = [...FORBIDDEN_WORDS, '적정'] as const;

export function forbiddenInFundingMix(text: string): string[] {
  const t = stripAllowedNouns(text);
  return FUNDING_MIX_FORBIDDEN_WORDS.filter((w) => t.includes(w));
}

/** 고유명사라 검사하지 않는 필드(허용 목록). P18 B-3: src/config/wordingAllowlist.ts 한 곳에서 관리 */
export { PROPER_NOUN_FIELDS, PROPER_NOUN_TEXT_ALLOW } from '../config/wordingAllowlist';

/** 결과 파일에서 검사하는 설명 필드 */
export const DESCRIPTION_FIELDS = [
  'reasons',
  'notes',
  'note',
  'warnings',
  'message',
  'causes',
  'detail',
  'model',
  'smoothing',
] as const;

/** 문자열에 든 쓰면 안 되는 말(없으면 빈 배열) */
export function forbiddenIn(text: string): string[] {
  const t = stripAllowedNouns(text);
  return FORBIDDEN_WORDS.filter((w) => t.includes(w));
}

/**
 * P53 D170 목적 기능 문구(목적 카드·용어 사전 목적 항목·persona-rules my_case)에만 더 막는 말. 앱 전체 목록에 넣지 않는 까닭:
 * 중개사무소 상호 같은 원자료 이름에 들어 있을 수 있어서다(고유명사 칸). "세금 줄이는 매물" 같은 표현을 쓰지 않는다.
 */
export const PURPOSE_FORBIDDEN_WORDS: readonly string[] = ['절세', '유리한', '세금 줄이', '세금을 줄이', '인기', '순위', '점수'];
export function forbiddenInPurpose(text: string): string[] {
  const t = stripAllowedNouns(text);
  return [...new Set([...forbiddenIn(text), ...PURPOSE_FORBIDDEN_WORDS.filter((w) => t.includes(w))])];
}

/**
 * 객체를 돌며 설명 필드(DESCRIPTION_FIELDS)의 문자열만 검사한다. 고유명사 필드는 건너뛴다.
 * 반환: "경로: 말" 목록
 */
export function scanDescriptionFields(value: unknown, path = ''): string[] {
  const out: string[] = [];
  const visit = (v: unknown, p: string, inDesc: boolean) => {
    if (typeof v === 'string') {
      if (inDesc) for (const w of forbiddenIn(v)) out.push(`${p}: "${w}"`);
      return;
    }
    if (Array.isArray(v)) {
      v.forEach((x, i) => visit(x, `${p}[${i}]`, inDesc));
      return;
    }
    if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if ((PROPER_NOUN_FIELDS as readonly string[]).includes(k)) continue;
        visit(
          x,
          p ? `${p}.${k}` : k,
          inDesc || (DESCRIPTION_FIELDS as readonly string[]).includes(k),
        );
      }
    }
  };
  visit(value, path, false);
  return out;
}
