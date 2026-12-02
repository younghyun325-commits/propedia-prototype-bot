/**
 * DS2-1 새 디자인 화면 문구 한 곳 — `plain.<화면>.<자리>`. 새 화면(DS3~, ui.v2)은 문구를 여기서만 가져온다(기존 화면 문구는 옮기지 않음).
 * 값은 문자열 또는 개조식 배열. 규칙(tests/copy/plain-dictionary가 확인):
 * - 금지어(점수·순위·추천·도보·걸어서) 없음, 전문 용어(src/copy/glossary.ts)는 `more` 아래 개조식에서만
 * - 버튼 10자(공백 포함) · 제목 20자 · 설명 35자 · 카드 줄 22자 · 더보기 3줄·25자(공백 제외) — copy:budget과 같은 한도
 * - 규제 범위·기간·숫자는 쓰지 않는다(regulations.yaml이 맡음). 이번 단계(DS2)는 틀만 — 화면별 문구는 DS3부터 채운다.
 */
export const plain = {
  common: {
    next: '다음',
    unsure: '잘 모르겠어요',
    add: '담기',
    more: '자세히',
    close: '접기',
    start: '시작하기',
    priceUnknown: '가격 확인 불가 ?',
    unknown: '확인 불가',
  },
  home: {
    title: '조건에 맞는 집을 찾아요',
    desc: '예산과 사는 방식만 알려 주세요',
  },
  detail: {
    more: {
      regulation: {
        title: '살 때 구청 허가가 필요한 곳',
        bullets: ['정식 이름: 토지거래허가구역', '자세한 규칙은 규칙 화면에서 봐요'],
      },
      price: {
        title: '최근 팔린 가격',
        bullets: ['국토교통부 실거래가 기준', '신고 뒤 바뀔 수 있어요'],
      },
    },
  },
  /** /dev/ui 글 양 검사 예시(DS2 — copy:plain·copy:budget이 이 화면으로 동작을 시험) */
  devSample: {
    title: '조건에 맞는 집을 찾아요',
    desc: '예산과 사는 방식만 알려 주세요',
    cardPrice: '매매 17억~19억',
    cardName: '예시 단지',
    cardMatch: '예산 안',
    more: {
      title: '예산 안에 들어와요',
      bullets: ['실거래가 17억~19억', '예산 위쪽까지 여유 있음'],
    },
  },
} as const;

export type Plain = typeof plain;
