/**
 * DS13 H4 홈 큰 제목 문장 묶음 — 영현 님이 고른 문장 그대로(글자 하나도 고치지 않는다 · 더하거나 바꾸는 것은 영현 님만).
 * `/` = 줄바꿈 자리, `[ ]` = 강조(흰 글자 + 브랜드 그라디언트 상자). 한 문장 = 3줄 · 줄마다 공백 포함 11자 이하 · 강조 하나(tests/ds13/hero-copy).
 * 토글 '봐둔 곳이 있어요' = known(중개사 연결) · '아직 못 정했어요' = unknown(조건으로 찾기).
 */
export type HeroMode = 'known' | 'unknown';

export const HERO_SENTENCES: Record<HeroMode, readonly string[]> = {
  known: [
    '동네 중개사만 아는 / [알짜 매물]을 / 바로 받아보세요.',
    '부동산 앱에 없는 / [비공개 매물]까지 / 먼저 받아보세요.',
    '포털에 뜨기 전 / [새로 나온 매물]을 / 먼저 받아보세요.',
    '단지 이름만 넣으면 / [근처 중개사]가 / 먼저 연락드려요.',
    '부동산마다 일일이 / [전화하지 마세요.] / 중개사가 연락해요.',
    '여러 부동산에 / [한 번에 요청]하고 / 답을 받아보세요.',
    '더 이상 / [발품·전화] / 안 하셔도 돼요.',
  ],
  unknown: [
    '내 조건만 알려 주면 / [맞는 단지]를 / 골라 드려요.',
    '출퇴근부터 예산까지 / [내 기준에 맞는] / 아파트를 찾아요.',
    '수많은 단지 중에서 / [나에게 맞는 곳]만 / 골라 보여 드려요.',
    '예산과 생활권에 / [꼭 맞는 아파트]를 / 지도에서 바로 봐요.',
    '위치부터 예산까지 / [딱 맞는 오피스텔]을 / 빠르게 찾아요.',
    '쓰고 있는 AI에게 / [말하듯 조건을] / 알려 주세요.',
    '복잡한 비교 없이 / [내 조건 그대로] / 단지를 골라 봐요.',
  ],
};

/** 한 줄 = 강조 앞 글 · 강조 글 · 강조 뒤 글(강조가 없는 줄은 hi가 빈 글) */
export interface HeroLine {
  before: string;
  hi: string;
  after: string;
}

/** "a / [b]c / d" → 줄 3개(대괄호를 풀어 강조 칸으로) */
export function parseHero(sentence: string): HeroLine[] {
  return sentence.split(' / ').map((line) => {
    const m = /^(.*)\[(.+)\](.*)$/.exec(line);
    return m ? { before: m[1]!, hi: m[2]!, after: m[3]! } : { before: line, hi: '', after: '' };
  });
}

/** 줄을 이은 보통 글(읽기 프로그램 이름·시험) */
export const heroPlain = (sentence: string): string =>
  parseHero(sentence)
    .map((l) => l.before + l.hi + l.after)
    .join(' ');

/** 한 문장을 보여 주는 시간(ms) — D605 기본값 */
export const HERO_INTERVAL_MS = 5000;
