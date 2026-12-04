/**
 * DS5-1 F 상세 정보 박스 문구 한 곳(교육·교통·단지 정보·이 땅에 걸린 구역·지도에 같이 보기) + 출처 표(`sourceLabels`).
 * 한 줄 = 항목 이름 + 결과(이름·거리·개수·예/아니오). 설명 문장·근거 문장은 줄에 넣지 않는다(F-1).
 * 구역 설명(2~3문장: 무엇인지 → 사는 사람에게 무슨 뜻인지)은 펼친 더보기 안에서만 — 구체 숫자(기간·면적·높이 기준)는 '확인 전'.
 * 금지어(점수·순위·추천·도보·걸어서) 없음, 거리는 "직선거리"만.
 */
import type { ZoningKey } from '../domain/zoningForBuyers';
import { plainDetail } from './plainDetail';

/** "2023-09-22" → "2023년 9월" */
const ymText = (d: string) => {
  const m = /^(\d{4})-(\d{2})/.exec(d);
  return m ? `${m[1]}년 ${Number(m[2])}월` : d;
};

/** "2026-04-01" → "2026.04.01" */
const dotDate = (d: string) => d.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, '$1.$2.$3');

const plainZoningDist =(m: number) => (m < 1000 ? `${Math.round(m)}m` : `${String(Math.round(m / 100) / 10)}km`);

export const plainZoning = {
  /** 박스마다 맨 아래 한 번 */
  straight: '거리는 직선거리예요',
  // DS5-5 C: 두 글은 상세 첫 덩어리도 쓰므로 원본은 plainDetail(이 파일을 상세 첫 덩어리에 싣지 않으려고)
  unknown: plainDetail.unknownMark,
  more: '자세히',
  close: plainDetail.fold,
  sourceTip: (s: string) => `출처: ${s}`,
  /** DS5-3 거리 표기 한 곳 — 1km 미만은 정수 m, 1km부터는 소수 한 자리 km("1.2km", 끝 .0은 뺌) */
  dist: plainZoningDist,
  box: {
    edu: '교육',
    transit: '교통',
    life: '생활',
    info: '단지 정보',
    official: '나라가 정한 가격',
    zoning: '이 땅에 걸린 구역',
    redev: '개발 계획',
    layers: '지도에 같이 보기',
    mine: '나에게 중요한 것',
  },
  /**
   * DS10 S9(D537) 상세 "나에게 중요한 것" — 한 줄 요약(P54 틀) + 규칙 3개(`내 조건에서는 →` · `원문 ↗`) + `기타 규칙 n개` + "더 알려 주기"(목적별 질문, 이 기기에만).
   * 세율·기간·금액 숫자는 쓰지 않는다(문장에 숫자 없음 — check:persona-rules), 확인 전 문장은 '확인 전'.
   */
  mine: {
    unset: '목적을 고르면 나에게 맞는 순서로 보여 줘요',
    myCase: '내 조건에서는 →',
    others: (n: number) => `기타 규칙 ${n}개`,
    unverified: '확인 전',
    ask: '더 알려 주기',
    askNote: '답은 이 기기에만 저장돼요',
    /** DS10 S12(D552) 연·월 질문의 "모름" */
    unknownAnswer: '모름',
    source: '목적별 규칙(확인 전 문장 포함)',
    /** 새 화면 쉬운 이름(목록에 없으면 규칙 이름 그대로) */
    names: { reg_land_permit: '살 때 구청 허가', reg_adjusted_area: '세금 규칙이 더 센 곳', reg_speculation_area: '대출 규칙이 더 센 곳', reg_member_transfer: '조합원 자격 넘기기 제한' } as Record<string, string>,
    close: '닫기',
  },
  /**
   * DS5-4 B 개발 계획 박스 — 원자료 사실만(이름·종류·단계·그 단계 날짜·직선거리). 사업이 가격·생활에 줄 영향, 끝나는 때,
   * 좋고 나쁨을 말하지 않는다(금지 목록은 tests/ds5-4/redev-ui). 단계 설명은 펼친 더보기 안에서만(2문장 — 무엇인지 → 사는 사람에게 무슨 뜻인지).
   */
  redev: {
    self: (kind: string) => `이 단지는 ${kind}을 추진하고 있어요`,
    stage: '지금 단계',
    /** DS10 S12(D544) 고시에 적힌 계획 숫자 줄 이름(출처는 ⓘ) */
    plan: '계획 숫자',
    stageValue: (stage: string, date: string | null) => (date ? `${stage} · ${ymText(date)}` : stage),
    stageUnknown: '단계 확인 불가 ?',
    barLabel: (n: number, total: number, stage: string) => `${total}단계 중 ${n}단계, ${stage}`,
    near: (kind: string, stage: string | null, m: number) => `${kind} · ${stage ?? '단계 확인 불가 ?'} · ${plainZoningDist(m)}`,
    none: '1km 안에 진행 중인 정비사업이 없어요',
    noneOther: '1km 안에 다른 정비사업은 없어요',
    noPoint: '위치를 몰라 근처 사업은 확인 불가 ?',
    /** DS10 S6(D534): 공식 기관 원문 링크 글은 화면 어디서나 "원문 ↗" 하나 */
    official: '원문',
    /** DS10 S8(D536) 사업마다 공식 기관 조감도·배치도 페이지(그림은 가져오지 않음) · 없으면 한 줄 · 지도 미래 모습 열기 */
    rendering: '조감도',
    layout: '배치도',
    gathering: '조감도 자료를 모으고 있어요',
    openFuture: '미래 모습 보기',
    /** 지도 구역 카드 */
    mapCard: (stage: string | null, date: string | null) => (stage ? (date ? `${stage} · ${ymText(date)}` : stage) : '단계 확인 불가 ?'),
    close: '닫기',
  },
  /** 단계 설명(단계 코드 → 두 문장, 문장마다 공백 빼고 25자 이하 — 열린 더보기 줄 한도) */
  redevStageExplain: {
    zone: ['낡은 단지를 다시 짓기로 정한 단계예요.', '사업이 실제로 될지는 아직 정해지지 않았어요.'],
    committee: ['주민이 조합을 만들려고 모인 단계예요.', '조합이 생기기 전이라 계획이 바뀔 수 있어요.'],
    union: ['주민이 사업을 이끌 조합을 세운 단계예요.', '사고팔 때 지킬 규칙이 생길 수 있어요.'],
    design_review: ['새 건물 설계를 시가 살펴보는 단계예요.', '이 뒤에 사업 허가를 받아야 해요.'],
    project_ok: ['구청이 사업 계획을 허가한 단계예요.', '이 뒤에 분양 계획을 정해요.'],
    mgmt_plan: ['새 집을 누가 얼마에 받을지 정한 단계예요.', '이 뒤에 주민이 이사 나가고 철거해요.'],
    relocation: ['주민이 이사 나가고 건물을 허무는 단계예요.', '이 기간에는 지금 집에서 살 수 없어요.'],
    construction: ['새 건물을 짓기 시작한 단계예요.', '다 지어질 때까지 들어가 살 수 없어요.'],
    done: ['새 건물을 다 지은 단계예요.', '들어가 살 날짜는 조합에 확인해 보세요.'],
  } as Record<string, readonly [string, string]>,
  edu: {
    elementary: '초등학교',
    middle: '중학교',
    academy: '학원',
    library: '도서관',
    academyCount: (r500: number | null, r1k: number | null) =>
      [r500 !== null ? `500m 안 ${r500.toLocaleString('ko-KR')}곳` : null, r1k !== null ? `1km 안 ${r1k.toLocaleString('ko-KR')}곳` : null].filter(Boolean).join(' · '),
  },
  transit: {
    subway: '지하철',
    second: '두 번째 역',
    bus: '버스',
    busNear: '300m 안 정류장',
    near2km: '2km 안 역',
    count: (n: number) => `${n.toLocaleString('ko-KR')}곳`,
    commute: '자주 가는 곳까지',
    station: (name: string, m: number, line: string | null) => `${name}역 ${plainZoningDist(m)}${line ? ` (${line})` : ''}`,
    minutes: (n: number) => `약 ${n}분`,
  },
  /** DS5-3 C 생활 박스(대형마트·병원·공원) */
  life: {
    mart: '대형마트',
    hospital: '병원',
    hospitalCount: (n: number) => `1km 안 ${n.toLocaleString('ko-KR')}곳`,
    general: '종합병원',
    park: '공원',
  },
  /**
   * DS10 S12(D545) 상세 "공시 가격" 박스 — 공시가격(평형대별 가운데값)·개별공시지가(대표 필지 최근 값)·관리비(받은 자료가 없으면 그렇다고).
   * 세금 계산에 쓰는 정부 기준값이라 실제 거래 가격과 다르다는 말은 ⓘ·접힌 줄 안.
   */
  official: {
    pubPrice: '나라가 정한 집값',
    pubPriceValue: (won: string, band: string) => `약 ${won}(${band})`,
    landPrice: '땅값',
    landPriceValue: (perM2: string, year: number) => `㎡당 ${perM2}(${year}년)`,
    fee: '관리비',
    feeNone: '자료를 아직 받지 못했어요',
    feeValue: (won: string) => `세대당 월 ${won}`,
    history: '땅값 흐름',
    loading: '공시지가 자료를 불러오고 있어요',
    failed: '공시지가 자료를 불러오지 못했어요',
    year: (y: number) => `${y}년`,
    change: (pct: number) => (pct === 0 ? '전년과 같아요' : `전년보다 ${Math.abs(pct).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}% ${pct > 0 ? '높아요' : '낮아요'}`),
    note: '세금 계산에 쓰는 정부 기준값이에요. 실제 거래 가격과 달라요',
    landNote: '단지 전체 땅 1㎡ 값이라 집 한 채 값과 달라요',
    noLand: '이 단지 땅의 공시지가 자료가 없어요',
  },
  info: {
    builtNone: '지은 해는 확인 불가 ?',
    households: (n: number) => `${n.toLocaleString('ko-KR')}세대`,
    householdsNone: '세대 수는 확인 불가 ?',
    parking: '주차',
    parkingPer: (n: number) => `세대당 ${n.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}대`,
  },
  zoning: {
    open: '구역 보기',
    loading: '구역 정보를 불러오고 있어요',
    failed: '구역 정보를 불러오지 못했어요',
    retry: '다시 시도',
    empty: '집을 살 때 영향이 있는 구역은 없어요',
    edge: '(단지 경계에 걸쳐 있어요)',
    noPnu: '이 단지는 땅 번호가 없어 구역을 볼 수 없어요',
  },
  /** DS10 S6(D534) 지도 고시·사업 구역 카드(이름 · 기간 · 원문) */
  gosi: {
    period: (from: string | null, to: string | null) => (from && to ? `${dotDate(from)} ~ ${dotDate(to)}` : from ? `${dotDate(from)}부터` : '기간 확인 불가 ?'),
    /** 사업 구역은 기간 대신 그 고시·공고 날짜 */
    noticed: (d: string | null) => (d ? `고시·공고 ${dotDate(d)}` : '날짜 확인 불가 ?'),
    preview: '원문 쪽 보기',
    previewClose: '쪽 닫기',
    previewAlt: (title: string, page: number) => `${title} 원문 ${page}쪽`,
    loading: '불러오고 있어요',
    /** DS10 S12(D551) 고시 "쉽게 말하면"(gosi-plain.json 사람이 쓴 1~2줄) — 기본 접힘, 검토 전이면 '확인 전' */
    plain: '쉽게 말하면',
    plainClose: '닫기',
    plainDraft: '확인 전',
  },
  /** 구역 설명 — 무엇인지 → 사는 사람에게 무슨 뜻인지(2~3문장) */
  zoningExplain: {
    zone_residential: '사람이 사는 집을 짓도록 정한 땅이에요. 종류에 따라 지을 수 있는 건물의 높이와 크기가 달라요. 나중에 새로 지을 때 얼마나 크게 지을 수 있는지에 영향을 줘요.',
    zone_commercial: '가게와 사무실 건물을 주로 짓도록 정한 땅이에요. 집 주변에 큰 건물이 들어서고 붐빌 수 있어요.',
    zone_industrial: '공장 같은 시설을 짓도록 정한 땅이에요. 집 주변에 공장이나 창고가 있을 수 있어요.',
    zone_green: '자연을 지키려고 건물을 많이 짓지 못하게 정한 땅이에요. 지을 수 있는 건물이 크게 제한돼요.',
    overcrowd: '수도권에 사람과 시설이 너무 몰리지 않게 관리하는 지역이에요. 세금이나 세입자 보호 금액 같은 몇몇 기준이 다른 지역과 달라요. 자세한 기준은 확인 전이에요.',
    land_permit: '이 지역에서 집을 사려면 먼저 구청 허가를 받아야 해요. 허가를 받으면 정해진 기간 동안 직접 살아야 할 수 있어요. 기간 같은 자세한 기준은 확인 전이에요.',
    speculation: '집값이 빠르게 오른 곳이라 나라가 따로 관리하는 지역이에요. 대출이나 세금 규칙이 다른 곳보다 엄격할 수 있어요. 자세한 기준은 확인 전이에요.',
    redevelop: '낡은 건물을 허물고 새로 짓기로 정한 곳이에요. 사업이 진행되는 단계에 따라 집을 사고팔 때 지켜야 할 규칙이 생길 수 있어요.',
    height: '길을 따라 건물을 지을 수 있는 높이를 정해 둔 곳이에요. 나중에 새로 지을 때 건물 높이에 영향을 줄 수 있어요. 높이 기준은 확인 전이에요.',
    district_plan: '동네 모습을 계획대로 만들려고 건물의 쓰임과 크기를 따로 정한 곳이에요. 새로 짓거나 고칠 때 이 계획을 따라야 해요.',
  } as Record<ZoningKey, string>,
};

/**
 * 출처 표(F-1) — 본문에 쓰지 않고 데스크톱은 박스 제목 옆 ⓘ(마우스를 올리면), 모바일은 박스 맨 아래 작은 회색 한 줄.
 * 기준 달은 단지 사실 파일의 `data_as_of`(자료마다 다름)에서 — 없으면 이름만.
 */
export type SourceKey = 'edu' | 'transit' | 'life' | 'info' | 'official' | 'zoning' | 'redev' | 'brokers';
export const sourceLabels: Record<SourceKey, { name: string; asOfKey: string | null }> = {
  edu: { name: '학교 위치 공개 자료', asOfKey: 'education' },
  // 모바일 박스 아래 한 줄(보조 줄 22자 한도 — 기준 달 포함)이라 이름을 짧게. 자세한 자료 이름은 docs/data/SOURCES.md
  transit: { name: '지하철역·버스 공개 자료', asOfKey: 'transit' },
  /** DS5-3 기준일은 사실 파일 머리에 칸이 없어 생활 사실의 as_of(받은 날)를 넘겨받는다(infoBoxes) */
  life: { name: '인허가·공원 공개 자료', asOfKey: 'life' },
  info: { name: 'K-apt 단지 정보', asOfKey: 'kapt_detail' },
  /** DS10 S12(D545) 공시가격(브이월드)·개별공시지가(서울시 OA-1180) — 기준일은 공시가격 as_of(그해 1월 1일) */
  official: { name: '집값·땅값 공개 자료', asOfKey: 'official' },
  zoning: { name: '토지이용계획(브이월드)', asOfKey: null },
  /** DS5-4 서울시 정비사업 추진현황(OA-22856) — 기준일은 사실 redev.* 의 as_of(엑셀 기준 달)를 넘겨받는다 */
  redev: { name: '정비사업 추진현황', asOfKey: 'redev' },
  /** DS5-5 A(D503) 서울 열린데이터광장 중개업소 등록 자료(OA-23037) — 기준일은 brokers.json source_as_of */
  brokers: { name: '중개업소 등록 자료', asOfKey: 'brokers' },
};

/** "2026-10-01" · "2026-10" → "2026년 10월 기준", 없으면 null */
export function asOfMonth(d: string | null | undefined): string | null {
  const m = d ? /^(\d{4})-(\d{2})/.exec(d) : null;
  return m ? `${m[1]}년 ${Number(m[2])}월 기준` : null;
}

export function sourceLine(key: SourceKey, asOf: Record<string, string | null> | null | undefined, zoningAt?: string | null): string {
  const s = sourceLabels[key];
  const when = key === 'zoning' ? (zoningAt ? asOfMonth(zoningAt) : '조회한 날 기준') : asOfMonth(s.asOfKey ? (asOf?.[s.asOfKey] ?? null) : null);
  return when ? `${s.name} · ${when}` : s.name;
}
