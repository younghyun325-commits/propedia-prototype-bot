/**
 * P49 단지 카드 "내 조건으로 본 좋은 점·아쉬운 점"(D136·D137)·"계획대로 되면"(D138)·"내 AI에게 물어보기"(D139) 문구 한 곳.
 * 사이트는 판단하지 않는다: 사실을 사용자 조건과 비교한 결과만 쓴다. 좋은 단지·위험·추천·전망·시점·가격 예측 말을 쓰지 않는다(tests/p49-words).
 * 숫자 표기는 지금 카드(FitWhy·사업 카드)와 같은 함수(engine/trace man, future cardModel fmtNum)를 쓴다.
 */

export const PROS_CONS_COPY = {
  /** 접히는 섹션 제목(글자 예산 제목 12자 — 전체 이름은 펼친 첫 줄) */
  title: '좋은 점·아쉬운 점',
  fullName: '내 조건으로 본 좋은 점·아쉬운 점',
  good: '좋은 점',
  short: '아쉬운 점',
  rules: '알아 둘 규칙',
  must: '(꼭)',
  more: (n: number) => `${n}줄 더 보기`,
  undetermined: (labels: readonly string[]) => `판정하지 않은 조건: ${labels.join(', ')}`,
  footer: '내가 고른 조건과 비교한 사실이에요. 좋은 단지인지는 정하지 않아요.',
  noConditions: '조건을 넣으면 비교해 드려요',
  addConditions: '조건 넣기',
  noBudget: '예산을 넣으면 가격도 비교해요',
  noGood: '내 조건에 맞는 항목이 아직 없어요',
  noShort: '내 조건에서 아쉬운 항목이 없어요',
  sourcePrefix: '출처: ',
  asOfPrefix: '기준일 ',
  openSource: '근거 보기',
  /** 머리 요약(숫자는 data-role="name"으로 글자 예산 밖) */
  headParts: { good: '좋은 점', short: '아쉬운 점', rules: '알아 둘 규칙' },
  // ── 줄 ──
  priceCash: (range: string) => `내 돈으로 볼 수 있는 값 안이에요(추정 ${range})`,
  priceLimit: (range: string) => `내 가격 기준 안이에요(추정 ${range})`,
  priceFunds: (range: string) => `필요한 내 돈이 보유 자산 안이에요(필요한 내 돈 ${range})`,
  priceLoan: (cash: string, loan: string) => `대출 추정을 더하면 값 안이에요(내 돈 ${cash} + 대출 추정 ${loan})`,
  pricePartial: (range: string | null) => `추정 범위가 내 기준에 걸쳐 있어요${range ? `(추정 ${range})` : ''}`,
  pricePartialFunds: (range: string | null) => `필요한 내 돈 범위가 보유 자산에 걸쳐 있어요${range ? `(필요한 내 돈 ${range})` : ''}`,
  priceNoLoan: (range: string | null) => `추정 범위가 내 돈보다 높고, 대출을 더한 계산은 하지 못했어요${range ? `(추정 ${range})` : ''}`,
  priceFailLoan: (low: string | null) => `대출 추정을 더해도 값 밖이에요${low ? `(추정 아래쪽 ${low})` : ''}`,
  priceFailLimit: (low: string | null) => `추정 범위가 내 가격 기준 밖이에요${low ? `(추정 아래쪽 ${low})` : ''}`,
  priceFailFunds: (low: string | null) => `필요한 내 돈이 보유 자산보다 많아요${low ? `(가장 적게 ${low})` : ''}`,
  bandPass: (label: string, n: number | null) =>
    n && n > 0 ? `고른 평형대(${label}) 최근 3년 매매 ${n.toLocaleString('ko-KR')}건` : `고른 평형대(${label}) 거래 기록이 최근 3년에 있어요`,
  bandFail: (label: string) => `고른 평형대(${label}) 거래가 최근 3년 없어요`,
  officetelBandPass: (label: string) => `고른 오피스텔 면적(${label}) 거래 기록이 최근 3년에 있어요`,
  officetelBandFail: (label: string) => `고른 오피스텔 면적(${label}) 거래가 최근 3년 없어요`,
  // ── 출처 이름 ──
  priceSource: '추정 시세(국토교통부 아파트 매매 실거래가로 계산)',
  officetelPriceSource: '추정 시세(국토교통부 오피스텔 매매 실거래가로 계산)',
  loanSource: '대출 추정(주택담보대출 규칙 — 확인 전)',
  tradeSource: '국토교통부 아파트 매매 실거래가',
  officetelTradeSource: '국토교통부 오피스텔 매매 실거래가',
  regulationSource: '규제 지정 정보(regulations.yaml, 언론 보도 기준)',
  educationSource: '교육 시설 자료',
  // ── 판정하지 않은 조건 이름 ──
  undeterminedPrice: '가격(추정 시세 없음)',
  undeterminedBand: '평형대',
} as const;

/** "좋은 점 n · 아쉬운 점 m"(+ " · 알아 둘 규칙 k") — 화면은 숫자를 따로 감싼다 */
export function prosConsHead(n: { good: number; short: number; rules: number }, withRules = true): string {
  const parts = [`${PROS_CONS_COPY.headParts.good} ${n.good}`, `${PROS_CONS_COPY.headParts.short} ${n.short}`];
  if (withRules && n.rules > 0) parts.push(`${PROS_CONS_COPY.headParts.rules} ${n.rules}`);
  return parts.join(' · ');
}

/** 한 묶음 기본으로 보이는 줄 수(넘치면 [더 보기]) */
export const PROS_CONS_LIMIT = { good: 4, short: 4, rules: 2 } as const;

export const PLAN_OUTLOOK_COPY = {
  title: '계획대로 되면',
  what: (kind: string, name: string) => `어떤 사업: ${kind}(${name})`,
  /** 화면: 이름은 data-role="name"으로 따로 감싼다 */
  whatLead: (kind: string) => `어떤 사업: ${kind}`,
  now: (cur: number, total: number, stage: string) => `지금: ${cur}/${total}단계 ${stage}`,
  left: (n: number) => (n > 0 ? `남은 단계 ${n}개` : '마지막 단계예요'),
  numbersLead: '계획 숫자: ',
  distance: (m: number) => `구역까지 직선 ${m.toLocaleString('ko-KR')}m`,
  inside: '이 단지가 구역 안에 있어요',
  // DS10 S8(D536) 이름 "계획대로 지어지면" → "미래 모습"
  view3d: '미래 모습 3D로 보기',
  viewPlan: '미래 모습 지도에서 보기',
  plain: '쉽게 말하면 보기',
  card: '사업 카드 보기',
  pending: '계획 숫자가 아직 정리되지 않았어요',
  footer: '계획은 바뀔 수 있어요. 언제 끝날지는 알 수 없어요.',
  /** 머리 요약: "은마아파트 재건축 · 2/13단계"(+ " 외 n곳") */
  head: (name: string, cur: number | null, total: number | null, more: number) =>
    `${name}${cur && total ? ` · ${cur}/${total}단계` : ''}${more > 0 ? ` 외 ${more}곳` : ''}`,
  noPage: '원문 쪽',
} as const;

export const ASK_AI_COPY = {
  button: '내 AI에게 물어보기',
  copied: '복사했어요. AI 대화창에 붙여 넣으세요.',
  failed: '복사하지 못했어요',
  note: '돈 정보(예산·소득·대출)는 넣지 않아요.',
  head: (name: string, dong: string, id: string) => `Propedia 단지: ${name}(${dong}), 단지 id ${id}`,
  conditions: '내 조건: ',
  ask: 'Propedia에 연결돼 있으면 get_complex로 이 단지 사실을 받아서, 내 조건 기준 장점·단점과 주변 계획을 정리해 줘. 가격은 내가 앱에서 따로 볼게.',
  factsLead: '연결이 안 돼 있으면 참고할 사실:',
  linkLead: '조건 링크(돈 정보 없음): ',
  stationM: (m: number) => `역 기준 직선 ${m.toLocaleString('ko-KR')}m`,
  must: '꼭',
  nice: '있으면 좋음',
} as const;

/** MCP get_complex facts_for_ai 고정 칸 */
export const FACTS_FOR_AI_NOTE = '가격은 사용자 앱에서만 판정돼요';
export const FACTS_FOR_AI_TOOL_LINE = '이 사실을 바탕으로 판단은 대화에서 해 주세요.';
