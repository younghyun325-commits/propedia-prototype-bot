/**
 * DS12-C C1(D598) 개발 계획 패널 문구 한 곳. 원자료·고시에 적힌 사실만 말한다 — 사업 영향·끝나는 때·좋고 나쁨 말은 쓰지 않는다
 * (금지어는 glossary BANNED_WORDS + tests/ds12/c1-plan-panel). 모르는 값은 '확인 불가 ?'.
 */
const ym = (d: string) => `${d.slice(0, 4)}.${d.slice(5, 7)}`;

export const plainPlan = {
  label: '개발 계획',
  close: '닫기',
  closeLabel: '개발 계획 닫기',
  grow: '크게 보기',
  shrink: '작게 보기',
  loading: '사업 자료를 받고 있어요',
  missing: '이 사업 자료를 찾지 못했어요',
  head: (kind: string, stage: string | null) => (stage ? `${kind} · ${stage}` : `${kind} · 단계 확인 불가 ?`),
  sourceLine: (asOf: string | null) => (asOf ? `정비사업 추진현황 · ${ym(asOf)} 기준` : '정비사업 추진현황'),
  change: {
    title: '이렇게 바뀌어요',
    floors: '최고 층수',
    households: '세대수',
    buildings: '동수',
    far: '용적률',
    bcr: '건폐율',
    floorsValue: (n: number) => `${n}층`,
    householdsValue: (n: number) => `${n.toLocaleString('ko-KR')}세대`,
    buildingsValue: (n: number) => `${n}개 동`,
    pctValue: (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`,
    nowHouseholds: (n: number) => `(지금 ${n.toLocaleString('ko-KR')}가구)`,
    unknown: '확인 불가 ?',
    none: '구체적인 계획 숫자는 아직 정해지지 않았어요',
    rendering: '조감도',
    layout: '배치도',
    future: '미래 모습 보기',
  },
  steps: {
    title: '어디까지 왔나요',
    where: (n: number, at: number) => `${n}단계 중 ${at}번째예요. 앞으로 ${n - at}단계가 남았어요.`,
    allDone: (n: number) => `${n}단계를 모두 지났어요.`,
    unknown: '지금 단계를 확인 불가 ?',
    passed: '지남',
    now: '지금',
    left: '남음',
  },
  about: {
    title: '어떤 사업인가요',
    /** 사실 한 문장(종류별) */
    sentence: (kind: string) =>
      kind === '재건축' ? '낡은 아파트를 허물고 다시 짓는 재건축 사업이에요.' : kind === '재개발' ? '낡은 동네를 새로 고치는 재개발 사업이에요.' : '이 일대를 다시 정비하는 사업이에요.',
  },
  history: {
    title: '지금까지',
    more: (n: number) => `더보기 ${n}개`,
    less: '접기',
    none: '날짜가 적힌 기록이 없어요',
    date: ym,
  },
  sources: {
    title: '근거',
  },
  srcLabel: (s: string) => `출처: ${s}`,
  /** ⓘ 안 출처 한 줄 */
  srcLine: (title: string, date: string | null, page: number | null) => [title, page ? `${page}쪽` : null, date].filter(Boolean).join(' · '),
} as const;
