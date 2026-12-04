/**
 * DS10 S6(D534) 화면 `원문 ↗` 링크 표 한 곳 — 공식 기관 도메인(.go.kr, domain/officialUrl)만.
 *  - 규제 지정 문서: 이 저장소 기록에 이미 있는 주소만 옮겨 적는다(새로 찾지 않음). 같은지 tests/ds10/official-links가 원자료와 대조한다
 *    · 토지거래허가구역 = gosi.json D5 "토지거래허가구역 재지정 및 조정 공고"(강남구)
 *    · 조정대상지역 = gosi.json D7 "조정대상지역 지정"(국가법령정보센터)
 *    · 투기과열지구 = persona-rules.yaml reg_speculation_area 출처 "투기과열지구 지정 공고"(국가법령정보센터 첨부, 영현 일괄 승인 D264)
 *  - 이 땅에 걸린 구역(토지이용계획): 토지이음 첫 화면(P30 — 땅 번호를 붙인 주소는 만들지 않음)
 * 지도 고시·사업 구역 짧은 라벨 규칙도 여기(`shortGosiLabel`).
 */
import { isOfficialUrl } from './officialUrl';

export interface OfficialDoc {
  title: string;
  url: string;
  /** 원자료 위치(대조 시험용) */
  from: string;
}

export const REGULATION_DOCS: Readonly<Record<'land-permit-seoul-apt' | 'adjusted-area' | 'overheated-district', OfficialDoc>> = {
  // DS12-C C0-2(D597) 강남구 전체 아파트 근거 = 국토교통부공고 제2025-1219호(강남구 게시 1075072 첨부 공고문, 2026-12-05 확인 — docs/data/SOURCES.md 2-1).
  // 옛 값(gosi.json D5, 1075080)은 서울시 재지정 공고로 압구정동 아파트지구만 해당 — 아래 LAND_PERMIT_APGUJEONG_DOC
  'land-permit-seoul-apt': {
    title: '토지거래허가구역 지정 공고(국토교통부공고 제2025-1219호)',
    url: 'https://www.gangnam.go.kr/board/B_000046/1075072/view.do?mid=ID05_0410',
    from: 'docs/data/SOURCES.md 2-1(국토교통부공고 제2025-1219호)',
  },
  'adjusted-area': {
    title: '조정대상지역 지정',
    url: 'https://law.go.kr/LSW/admRulInfoP.do?admRulSeq=2100000265026&chrClsCd=010201',
    from: 'gosi.json D7',
  },
  'overheated-district': {
    title: '투기과열지구 지정 공고',
    url: 'https://www.law.go.kr/LSW/flDownload.do?flSeq=157417797&bylClsCd=',
    from: 'persona-rules.yaml reg_speculation_area',
  },
};

/** DS12-C C0-2(D597) 압구정동 아파트지구 재지정 공고(서울특별시 공고 제2026-1141호 = gosi.json D5) — 아파트지구에 속한 단지만 두 번째 줄로 */
export const LAND_PERMIT_APGUJEONG_DOC: OfficialDoc = {
  title: '토지거래허가구역 재지정(서울특별시 공고 제2026-1141호, 압구정동 아파트지구)',
  url: 'https://www.gangnam.go.kr/board/B_000046/1075080/view.do?mid=ID05_0410',
  from: 'gosi.json D5',
};
/**
 * 압구정동 아파트지구에 속한 단지 id — 고시 원문 범위(도면 PDF 4쪽)로만 정한다. 지금 저장소에는 아파트지구 경계 자료가 없어
 * (gosi.json D5-01 "경계 데이터가 없어 법정동 단위") 아무 단지도 정할 수 없다 → 빈 목록(모든 단지에 기본 근거 하나만, D597 보수적).
 */
export const APGUJEONG_APT_DISTRICT_CX: ReadonlySet<string> = new Set<string>();

/** 단지의 토지거래허가구역 원문 줄(기본 근거 + 아파트지구에 속하면 재지정 공고) — 사이트 상세·MCP 같은 규칙 */
export function landPermitDocsFor(cxId: string): { label: 'all' | 'apgujeong'; doc: OfficialDoc }[] {
  const out: { label: 'all' | 'apgujeong'; doc: OfficialDoc }[] = [{ label: 'all', doc: REGULATION_DOCS['land-permit-seoul-apt'] }];
  if (APGUJEONG_APT_DISTRICT_CX.has(cxId)) out.push({ label: 'apgujeong', doc: LAND_PERMIT_APGUJEONG_DOC });
  return out;
}

/** 토지이용계획 원문(토지이음 첫 화면 — 땅 번호를 붙이지 않음) */
export const ZONING_SOURCE_URL = 'https://www.eum.go.kr/';

/** 공식 주소만 통과(아니면 null — 링크를 만들지 않음) */
export const officialOrNull = (u: string | null | undefined): string | null => (isOfficialUrl(u) ? (u as string) : null);

/**
 * 지도 고시·사업 구역 짧은 라벨(줌 15 이상): 규제·고시 = "○○동 506 일대 개발행위허가 제한 연장" → "개발행위허가 제한"(앞 위치·끝 '연장' 뺌),
 * 사업 = 짧은 이름(short_name)이 있으면 그것.
 */
export function shortGosiLabel(p: { kind?: string; name?: string; short_name?: string | null }): string {
  if (p.kind === 'project') return (p.short_name ?? p.name ?? '').trim();
  let s = (p.name ?? '').trim();
  const at = s.lastIndexOf('일대 ');
  if (at >= 0) s = s.slice(at + 3);
  return s.replace(/\s*(연장|변경)$/, '').trim();
}
