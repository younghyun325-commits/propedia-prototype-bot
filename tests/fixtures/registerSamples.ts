/**
 * P34 건축물대장 표본 3건(고정 자료) — **합성 표본**이다. 2026-11-21 사전 점검에서 키가 서비스에 등록되지 않아 실제 응답을 받지 못했고,
 * 필드 이름만 활용가이드(scripts/register/hub.ts)를 따랐다. 값은 테스트용으로 지은 것이며 실제 단지 값이 아니다(화면·public에 쓰지 않음).
 */
import type { HubItem } from '../../scripts/register/hub';

/** 표본 1: 아파트 3개 동(날짜 둘, 세대수가 많은 쪽이 대표) + 상가 1동(부속 아님, 근린생활시설) */
export const SAMPLE_APT_TITLE: HubItem[] = [
  { mgmBldrgstPk: 'A-1', dongNm: '101동', mainAtchGbCd: '0', mainPurpsCdNm: '공동주택', etcPurps: '아파트', useAprDay: '19990310', heit: '45.6', grndFlrCnt: '15', hhldCnt: '120' },
  { mgmBldrgstPk: 'A-2', dongNm: '102동', mainAtchGbCd: '0', mainPurpsCdNm: '공동주택', etcPurps: '아파트', useAprDay: '19990310', heit: '45.6', grndFlrCnt: '15', hhldCnt: '120' },
  { mgmBldrgstPk: 'A-3', dongNm: '103동', mainAtchGbCd: '0', mainPurpsCdNm: '공동주택', etcPurps: '아파트', useAprDay: '20010520', heit: '60.1', grndFlrCnt: '20', hhldCnt: '200' },
  { mgmBldrgstPk: 'A-4', dongNm: '상가동', mainAtchGbCd: '0', mainPurpsCdNm: '제2종근린생활시설', etcPurps: '', useAprDay: '20030101', heit: '9', grndFlrCnt: '2', hhldCnt: '0' },
];

/** 표본 1 전유공용면적: 101동 2개 호(전유 + 주거 공용 + 주차장 공용), 103동 1개 호(공용 줄 없음) */
export const SAMPLE_APT_EXPOS: HubItem[] = [
  { mgmBldrgstPk: 'A-1', dongNm: '101동', hoNm: '101호', flrGbCd: '20', exposPubuseGbCd: '1', mainPurpsCdNm: '공동주택', etcPurps: '아파트', area: '84.97' },
  { mgmBldrgstPk: 'A-1', dongNm: '101동', hoNm: '101호', flrGbCd: '20', exposPubuseGbCd: '2', mainPurpsCdNm: '공동주택', etcPurps: '계단실,복도', area: '25.10' },
  { mgmBldrgstPk: 'A-1', dongNm: '101동', hoNm: '101호', flrGbCd: '10', exposPubuseGbCd: '2', mainPurpsCdNm: '공동주택', etcPurps: '지하주차장', area: '40.00' },
  { mgmBldrgstPk: 'A-1', dongNm: '101동', hoNm: '102호', flrGbCd: '20', exposPubuseGbCd: '1', mainPurpsCdNm: '공동주택', etcPurps: '아파트', area: '59.90' },
  { mgmBldrgstPk: 'A-1', dongNm: '101동', hoNm: '102호', flrGbCd: '20', exposPubuseGbCd: '2', mainPurpsCdNm: '공동주택', etcPurps: '주거공용', area: '20.00' },
  { mgmBldrgstPk: 'A-1', dongNm: '101동', hoNm: '102호', flrGbCd: '20', exposPubuseGbCd: '2', mainPurpsCdNm: '공동주택', etcPurps: '관리사무소', area: '3.00' },
  { mgmBldrgstPk: 'A-3', dongNm: '103동', hoNm: '1501호', flrGbCd: '20', exposPubuseGbCd: '1', mainPurpsCdNm: '공동주택', etcPurps: '아파트', area: '120.50' },
  { mgmBldrgstPk: 'A-4', dongNm: '상가동', hoNm: '101호', flrGbCd: '20', exposPubuseGbCd: '1', mainPurpsCdNm: '제2종근린생활시설', etcPurps: '소매점', area: '30.00' },
];

/** 표본 2: 날짜가 같은 두 동이 세대수도 같음(이른 날짜 규칙 확인용이 아니라 단일 날짜), 높이 0·날짜 빈 값·형식 오류 동 */
export const SAMPLE_APT2_TITLE: HubItem[] = [
  { mgmBldrgstPk: 'B-1', dongNm: '1동', mainAtchGbCd: '0', mainPurpsCdNm: '공동주택', etcPurps: '아파트', useAprDay: '19790801', heit: '0', grndFlrCnt: '14', hhldCnt: '100' },
  { mgmBldrgstPk: 'B-2', dongNm: '2동', mainAtchGbCd: '0', mainPurpsCdNm: '공동주택', etcPurps: '아파트', useAprDay: '', heit: '38', grndFlrCnt: '0', hhldCnt: '100' },
  { mgmBldrgstPk: 'B-3', dongNm: '2동', mainAtchGbCd: '0', mainPurpsCdNm: '공동주택', etcPurps: '아파트', useAprDay: '1979', heit: '38', grndFlrCnt: '14', hhldCnt: '100' },
  { mgmBldrgstPk: 'B-9', dongNm: '경비실', mainAtchGbCd: '1', mainPurpsCdNm: '공동주택', etcPurps: '경비실', useAprDay: '19790801', heit: '3', grndFlrCnt: '1', hhldCnt: '0' },
];

/** 표본 3: 오피스텔 1동(업무시설) */
export const SAMPLE_OFFI_TITLE: HubItem[] = [
  { mgmBldrgstPk: 'C-1', dongNm: '', mainAtchGbCd: '0', mainPurpsCdNm: '업무시설', etcPurps: '오피스텔,근린생활시설', useAprDay: '20140612', heit: '72.3', grndFlrCnt: '20', hhldCnt: '0', hoCnt: '300' },
];
export const SAMPLE_OFFI_EXPOS: HubItem[] = [
  { mgmBldrgstPk: 'C-1', dongNm: '', hoNm: '501호', flrGbCd: '20', exposPubuseGbCd: '1', mainPurpsCdNm: '업무시설', etcPurps: '오피스텔', area: '23.10' },
  { mgmBldrgstPk: 'C-1', dongNm: '', hoNm: '501호', flrGbCd: '20', exposPubuseGbCd: '2', mainPurpsCdNm: '업무시설', etcPurps: '복도,계단', area: '15.20' },
  { mgmBldrgstPk: 'C-1', dongNm: '', hoNm: '502호', flrGbCd: '20', exposPubuseGbCd: '1', mainPurpsCdNm: '업무시설', etcPurps: '오피스텔', area: '33.00' },
];
