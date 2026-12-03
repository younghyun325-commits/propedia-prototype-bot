/**
 * DS2-1 쉬운 말 사전 — 새 디자인 화면(ui.v2)에서 **닫힌 더보기 밖**에 나오면 안 되는 말 → 대신 쓸 말.
 * `allowedInMore`가 true면 열린 더보기(data-more="body") 안에서는 써도 된다. 금지어(점수·순위·추천·도보·걸어서)는 어디서도 안 된다.
 * 검사는 src/copy/check.ts `checkPlain`(npm run copy:plain). 기존 화면의 금지어 검사(src/lib/wording.ts)는 그대로 둔다.
 */
export interface GlossaryEntry {
  /** 사전 이름(보고용) */
  term: string;
  /** 화면 글에서 찾을 글자(하나라도 있으면 걸림) */
  patterns: readonly string[];
  /** 화면에 쓸 말 */
  plain: string;
  /** 열린 더보기 안에서는 허용 */
  allowedInMore: boolean;
}

export const GLOSSARY: readonly GlossaryEntry[] = [
  { term: '호가', patterns: ['호가'], plain: '부르는 가격', allowedInMore: true },
  { term: '매물', patterns: ['매물'], plain: '지금 살 수 있는 집', allowedInMore: true },
  { term: '입주', patterns: ['입주'], plain: '들어갈 수 있는 때 / 들어갈 때', allowedInMore: true },
  { term: '실거래가', patterns: ['실거래'], plain: '실제 팔린 가격', allowedInMore: true },
  { term: '공시가격', patterns: ['공시가격'], plain: '나라가 정한 집값', allowedInMore: true },
  { term: '공시지가', patterns: ['공시지가'], plain: '땅값', allowedInMore: true },
  { term: '전용면적', patterns: ['전용면적', '전용 면적'], plain: '평 표기(예: 34평)', allowedInMore: true },
  { term: '준공', patterns: ['준공'], plain: '2018년에 지었어요 · 8년 됐어요', allowedInMore: true },
  { term: '토지거래허가구역', patterns: ['토지거래허가', '토지거래 허가'], plain: '살 때 구청 허가가 필요한 곳', allowedInMore: true },
  { term: '투기과열지구 · 조정대상지역', patterns: ['투기과열', '조정대상지역'], plain: '대출·세금 규칙이 더 센 곳', allowedInMore: true },
  { term: '조합설립인가', patterns: ['조합설립', '조합 설립인가'], plain: '재건축 2단계(조합 설립)', allowedInMore: true },
  { term: '고시 · 공고', patterns: ['고시', '공고'], plain: '구청·시 공식 알림', allowedInMore: true },
  { term: 'LTV · DSR', patterns: ['LTV', 'DSR'], plain: '빌릴 수 있는 돈 · 소득 대비 갚는 돈', allowedInMore: true },
  { term: '기회비용', patterns: ['기회비용'], plain: '집 대신 예금에 두면', allowedInMore: true },
  { term: '용도지역', patterns: ['용도지역'], plain: '이 땅에 지을 수 있는 것', allowedInMore: true },
];

/** 어디서도 쓰면 안 되는 말(더보기 안 포함) — 점수·순위·추천 금지(원칙 4), '직선거리'만(도보·걸어서 금지) */
export const BANNED_WORDS: readonly string[] = ['점수', '순위', '추천', '도보', '걸어서'];
