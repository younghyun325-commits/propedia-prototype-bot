/**
 * DS12-B B4(D592) 토지거래허가구역 펼친 내용 — 공식 원문에서 확인한 것만(2026-12-05 확인, 출처 docs/data/SOURCES.md).
 *  - 지정 범위·기간: 국토교통부공고 제2025-1219호(강남구 게시 1075072 첨부 공고문 PDF 1~2쪽)
 *  - 허가: 「부동산 거래신고 등에 관한 법률」 제11조 ①(법률 제20194호, 시행 2024.5.17.)
 *  - 서류: 같은 법 시행규칙 제9조 ①·②·⑥(국토교통부령 제1557호, 시행 2026.2.10.)
 *  - 허가 뒤: 법 제17조 ①, 시행령 제14조 ② 1호(대통령령 제36740호, 시행 2026.10.1.)
 * 원문에 없는 것(연장 여부·예외 요건)은 쓰지 않는다. 숫자(기간 "2년")는 원문 그대로지만 화면에서는 '확인 전' 배지를 붙인다(보수적으로).
 */
import { REGULATION_DOCS } from './officialDocs';

export const LAND_PERMIT_CHECKED_ON = '2026-12-05';

/** 지정 기간(공고문 "2. 허가구역 지정기간 : 2025년 10월 20일부터 2026년 12월 31일까지") */
export const LAND_PERMIT_PERIOD = { from: '2025-10-20', to: '2026-12-31' } as const;

// DS12-C C0-2(D597) 공고 링크는 officialDocs 한 곳(사이트·MCP 같은 링크)
export const LAND_PERMIT_SOURCES = {
  notice: { title: REGULATION_DOCS['land-permit-seoul-apt'].title, url: REGULATION_DOCS['land-permit-seoul-apt'].url },
  law: { title: '부동산 거래신고 등에 관한 법률', url: 'https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=259641' },
  rule: { title: '부동산 거래신고 등에 관한 법률 시행규칙', url: 'https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=283339' },
} as const;

export const LAND_PERMIT_COPY = {
  scopeTitle: '지정 범위',
  scope: '서울 25개 구의 아파트예요. 공고에 적힌 연립·다세대도 들어가요.',
  periodTitle: '지정 기간',
  period: '2025년 10월 20일부터 2026년 12월 31일까지예요.',
  periodNote: '지정 기간이 끝났을 수 있어요. 원문에서 연장 여부를 확인해 주세요.',
  beforeTitle: '사기 전에 받아야 할 것',
  before: '계약하기 전에 사는 사람과 파는 사람이 함께 구청 허가를 받아야 해요.',
  docsTitle: '내야 할 서류',
  docs: ['토지거래계약 허가신청서', '토지이용계획서', '토지취득자금 조달계획서'],
  docsNote: '등기사항증명서는 구청이 직접 확인해요.',
  afterTitle: '허가 뒤 지켜야 할 것',
  after: '허가받은 목적대로 써야 해요. 직접 살 집이면 산 날부터 2년 동안 직접 살아야 해요.',
  original: '원문',
  docAll: '강남구 전체 아파트',
  docApgujeong: '압구정동 아파트지구',
} as const;

/** 끝난 날이 지났거나 30일 안에 끝나면 회색 안내 한 줄(날짜는 'YYYY-MM-DD' 문자열 비교) */
export function permitPeriodNote(today: string, to: string = LAND_PERMIT_PERIOD.to): boolean {
  const t = Date.parse(`${today}T00:00:00Z`);
  const e = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(t) || Number.isNaN(e)) return true;
  return e - t <= 30 * 86_400_000;
}
