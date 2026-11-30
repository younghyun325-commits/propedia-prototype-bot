/**
 * A03b E-1 K-apt 공동주택관리비 3종 오퍼레이션 표 — 순수(네트워크 없음).
 * 기본 주소·오퍼레이션 개수·한국어 이름은 공공데이터포털 서비스 페이지(15057937·15059469·15059160)에서, 영문 경로는 2026-12-01 시험 호출로 확인했다:
 * 경로가 있으면 키 미등록이어도 코드 30, 경로가 없으면 코드 12(NO_OPENAPI_SERVICE_ERROR)라 둘을 가려 적었다(path: null = 아직 못 찾음).
 * 응답 칸 이름(amountField)은 실제 정상 응답을 받기 전이라 모두 null — 첫 정상 응답으로 채운다(docs/data/KAPT_FEE_API.md).
 */
import { FEE_COMMON_ITEMS, FEE_INDIVIDUAL_ITEMS } from '../../src/engine/facts/fees';

export type FeeService = 'common' | 'individual' | 'ltrf';
export interface FeeOp {
  service: FeeService;
  /** 사실 id 자리 코드(fees.ts 항목 코드, 장기수선충당금은 accrual·balance·rate·monthly_use) */
  code: string;
  name: string;
  /** 오퍼레이션 경로(서비스 기본 주소 뒤). null = 포털 페이지에 경로가 없고 시험으로도 못 찾음 */
  path: string | null;
  /** 응답에서 금액을 읽을 칸 이름(정상 응답 확인 전 null) */
  amountField: string | null;
}

export const FEE_SERVICE_BASE: Record<FeeService, string> = {
  common: 'https://apis.data.go.kr/1613000/AptCmnuseManageCostServiceV3',
  individual: 'https://apis.data.go.kr/1613000/AptIndvdlzManageCostServiceV3',
  ltrf: 'https://apis.data.go.kr/1613000/AptRepairsCostServiceV3',
};
export const FEE_SERVICE_PAGE: Record<FeeService, string> = {
  common: 'https://www.data.go.kr/data/15057937/openapi.do',
  individual: 'https://www.data.go.kr/data/15059469/openapi.do',
  ltrf: 'https://www.data.go.kr/data/15059160/openapi.do',
};
export const FEE_SERVICE_TITLE: Record<FeeService, string> = {
  common: '국토교통부_공동주택관리비(공용관리비)정보제공서비스',
  individual: '국토교통부_공동주택관리비(개별사용료)정보제공서비스',
  ltrf: '국토교통부_공동주택관리비(장기수선충당금)정보서비스',
};

/** 코드 → 확인된 경로(2026-12-01 시험: 코드 30이 온 경로) */
const COMMON_PATHS: Record<string, string | null> = {
  labor: 'getHsmpLaborCostInfoV3',
  taxdue: 'getHsmpTaxdueInfoV3',
  vehicle: 'getHsmpVhcleMntncCostInfoV3',
  etc: 'getHsmpEtcCostInfoV3',
  office: 'getHsmpOfcrkCostInfoV3',
  clothing: 'getHsmpClothingCostInfoV3',
  training: null,
  cleaning: 'getHsmpCleaningCostInfoV3',
  guard: 'getHsmpGuardCostInfoV3',
  disinfection: 'getHsmpDisinfectionCostInfoV3',
  elevator: 'getHsmpElevatorMntncCostInfoV3',
  homenet: 'getHsmpHomeNetworkMntncCostInfoV3',
  repairs: 'getHsmpRepairsCostInfoV3',
  facility: 'getHsmpFacilityMntncCostInfoV3',
  safety: 'getHsmpSafetyCheckUpCostInfoV3',
  disaster: 'getHsmpDisasterPreventionCostInfoV3',
  consign: 'getHsmpConsignManageFeeInfoV3',
};
const INDIVIDUAL_PATHS: Record<string, string | null> = {
  heating: 'getHsmpHeatCostInfoV3',
  hot_water: 'getHsmpHotWaterCostInfoV3',
  gas: 'getHsmpGasRentalFeeInfoV3',
  electricity: 'getHsmpElectricityCostInfoV3',
  water: 'getHsmpWaterCostInfoV3',
  waste: 'getHsmpDomesticWasteFeeInfoV3',
  rep_meeting: 'getHsmpMovingInRepresentationMtgInfoV3',
  insurance: 'getHsmpBuildingInsuranceFeeInfoV3',
  election: 'getHsmpElectionOrpnsInfoV3',
  septic: 'getHsmpWaterPurifierTankFeeInfoV3',
};
/** 장기수선충당금 4개(월사용액·충당금잔액·적립요율·월부과액) — 경로를 못 찾음 */
const LTRF: [string, string][] = [
  ['monthly_use', '월사용액'],
  ['balance', '충당금잔액'],
  ['rate', '적립요율'],
  ['accrual', '월부과액'],
];

/** 항목 코드 → 포털 한국어 이름 */
const COMMON_NAMES: Record<(typeof FEE_COMMON_ITEMS)[number], string> = {
  labor: '인건비',
  taxdue: '제세공과금',
  vehicle: '차량유지비',
  etc: '기타 부대비용',
  office: '제사무비',
  clothing: '피복비',
  training: '교육훈련비',
  cleaning: '청소비',
  guard: '경비비',
  disinfection: '소독비',
  elevator: '승강기 유지비',
  homenet: '지능형 홈네트워크 설비 유지비',
  repairs: '수선비',
  facility: '시설유지비',
  safety: '안전점검비',
  disaster: '재해예방비',
  consign: '위탁관리 수수료',
};
const INDIVIDUAL_NAMES: Record<(typeof FEE_INDIVIDUAL_ITEMS)[number], string> = {
  heating: '난방비',
  hot_water: '급탕비',
  gas: '가스사용료',
  electricity: '전기료',
  water: '수도료',
  waste: '생활폐기물 수수료',
  rep_meeting: '입주자대표회의 운영비',
  insurance: '건물보험료',
  election: '선거관리위원회 운영비',
  septic: '정화조오물 수수료',
};

export const FEE_OPS: readonly FeeOp[] = [
  ...FEE_COMMON_ITEMS.map((code) => ({ service: 'common' as const, code, name: COMMON_NAMES[code], path: COMMON_PATHS[code] ?? null, amountField: null })),
  ...FEE_INDIVIDUAL_ITEMS.map((code) => ({ service: 'individual' as const, code, name: INDIVIDUAL_NAMES[code], path: INDIVIDUAL_PATHS[code] ?? null, amountField: null })),
  ...LTRF.map(([code, name]) => ({ service: 'ltrf' as const, code, name, path: null, amountField: null })),
];

export function opsOf(service: FeeService | 'all'): FeeOp[] {
  return FEE_OPS.filter((o) => service === 'all' || o.service === service);
}

/** YYYYMM에서 n개월 전 */
export function ymMinus(ym: string, n: number): string {
  const i = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(4, 6)) - 1 - n;
  return `${Math.floor(i / 12)}${String((i % 12) + 1).padStart(2, '0')}`;
}

/** 지시 F-1: 예정 호출 = 단지 수 × 개월 × 오퍼레이션 수(경로를 모르는 것도 셈). 5만 건 넘으면 이번에는 최근 3개월만 */
export const FEE_PLAN_LIMIT = 50000;
export function planMonths(complexes: number, ops: number, requested: number | null): { months: number; planned: number; reduced: boolean } {
  const want = requested ?? 12;
  const planned = complexes * want * ops;
  if (requested === null && planned > FEE_PLAN_LIMIT) return { months: 3, planned: complexes * 3 * ops, reduced: true };
  return { months: want, planned, reduced: false };
}
