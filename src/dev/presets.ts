/**
 * P19 B 검토용 시작 상태(개발 전용). /dev/preset 화면과 tests/smoke-all·review 스크립트가 같이 쓴다.
 * import.meta.env.DEV일 때만 라우트가 등록되므로 운영 빌드(dist)에 이 파일이 들어가지 않는다(check:dist가 표식 문자열로 검사).
 *
 * - 값은 모두 **입력 예시 값**이다(실제 사람의 값이 아님). 규칙 숫자(LTV·DSR·세율 등)를 넣지 않는다.
 * - 단지·사무소 id는 public/data(complexes.json·officetels-complexes.json·brokers.json)에 있는 값이다.
 * - 시각은 고정 문자열(검토 결과가 날마다 바뀌지 않게).
 */
import { defaultQuestions } from '../lib/callScript';
import { emptySections, freshConditionProfile, newAnalysisId, useAnalysisStore, type AnalysisSections } from '../store/analysis';
import { DEFAULT_SPEAK, callPrepKey, type CallLog, type CallPrepEntry, type ContactPlanItem } from '../store/contacts';
import type { Favorite } from '../store/favorites';
import type { ScreenId } from '../screens';
import { emptyIntake, setIntakeField, type IntakeKey, type IntakeProfile, type IntakeValues } from '../domain/intakeProfile';
import { applyInference } from '../domain/intakeInfer';

/** check:dist가 dist에서 찾는 표식(이 문자열이 dist에 있으면 프리셋이 새어 나간 것) */
export const DEV_PRESET_MARKER = 'propedia-dev-preset-v1';

export type PresetId = 'baseline' | 'hanyang7_jeonse' | 'officetel_wolse' | 'boundary';

export interface PresetState {
  sections: AnalysisSections;
  favorites: Favorite[];
  contactPlan: ContactPlanItem[];
  callPrep: Record<string, CallPrepEntry>;
  callLogs: CallLog[];
}

export interface Preset {
  id: PresetId;
  /** 검토 문서·화면에 쓰는 이름(REVIEW_CHECKLIST.md와 같아야 함, 테스트) */
  name: string;
  purpose: string;
  /** 채운 뒤 보낼 화면 */
  start: ScreenId;
  build: () => PresetState;
}

const AT = '2026-11-16T09:00:00.000Z';
const DAY = '2026-11-16';

const sections = (s: Partial<AnalysisSections>): AnalysisSections => ({ ...emptySections(), ...s });
const fav = (kind: Favorite['kind'], id: string, bjd: string, order: number, band: string): Favorite => ({
  key: `${kind}:${id}`,
  kind,
  id,
  bjd_code: bjd,
  area_band: band,
  added_at: AT,
  order,
});
const contact = (complexKey: string, brokerId: string): ContactPlanItem => ({ complexKey, brokerId, addedAt: AT });
const prep = (
  q: Parameters<typeof defaultQuestions>[0],
  budgetText: string,
  moveInWhen = '2027년 상반기',
): CallPrepEntry => ({
  speakToggles: { ...DEFAULT_SPEAK },
  moveInWhen,
  budgetText,
  questions: defaultQuestions(q),
  updatedAt: AT,
});
const log = (p: Partial<CallLog> & Pick<CallLog, 'id' | 'brokerId' | 'complexKey'>): CallLog => ({
  callDate: DAY,
  listing: 'yes',
  askingMan: null,
  unitDong: '',
  unitFloor: '',
  unitFacing: '',
  areaM2: null,
  moveIn: '',
  maintenanceMan: null,
  tenant: null,
  tenantDepositMan: null,
  tenantRentMan: null,
  tenantEnd: '',
  lien: null,
  memo: '',
  nextContactDate: null,
  createdAt: AT,
  ...p,
});

// 데이터 id(public/data)
const EUNMA = { id: 'kapt:A13583507', name: '은마', bjd: '1168010600' };
/** 시나리오 1 조건 안 단지. P23 결정 D3-(b)로 조이너스도곡 → 강남자곡힐스테이트아파트(scripts/review/feasible.ts D3_FAVORITE_ID, tests/p20.test.ts가 같은지 확인) */
const FEASIBLE = { id: 'kapt:A10027985', name: '강남자곡힐스테이트아파트', bjd: '1168011200' };
const HANYANG7 = { id: 'aptseq:11680-384', name: '한양7', bjd: '1168011000' };
const SHERVILLE = { id: 'OF-1168010100-be6c4d25', name: '강남역 쉐르빌', bjd: '1168010100' };
const BROKER = {
  eunma: '11680-2019-00276', // 금마로공인중개사사무소(은마와 같은 필지)
  feasible: '11680-2022-00385', // 강남힐스테이트공인중개사사무소(자곡동, 단지 안 — S15 기본 정렬 "단지 안 먼저, 그다음 이름순"의 첫 사무소, scripts/review/feasible.ts firstNearBroker)
  hanyang: '11680-2022-00280', // 골드리얼티부동산중개법인주식회사(압구정동, 전화 칸에 번호 여럿)
  yeoksam: '11650-2021-00185', // 237공인중개사사무소(역삼동)
};

export const PRESETS: readonly Preset[] = [
  {
    id: 'baseline',
    name: '기준(조건 안 단지 + 조건 밖 은마)',
    purpose: '아파트·실거주·대출 사용의 기본 흐름 전체(S01~S17). 즐겨찾기는 조건 안 단지(강남자곡힐스테이트아파트)와 조건 밖 예시(은마)',
    start: 'S01',
    build: () => {
      const eunmaKey = `complex:${EUNMA.id}`;
      const feasibleKey = `complex:${FEASIBLE.id}`;
      return {
        sections: sections({
          conditions: { sizeMode: 'size', sizeBand: '30', regions: ['11680'] },
          listing: { assetTypes: ['apartment'], use: 'live' },
          preferences: {},
          funding: { cashMan: 80000, disposableAssetsMan: 40000, returningDepositMan: null, loanChoice: 'use', loanTypes: ['mortgage', 'credit'] },
          loanCommon: { annualIncomeMan: 10000, creditScoreBand: '800-899', existingMortgageMan: null, existingCreditLimitMan: 1000, existingOtherMan: null, monthlyOverrideOn: false },
          credit: { job: 'employee_general', tenure: 'gte1y' },
          mortgage: {
            priceMan: 160000,
            region: 'regulated',
            homes: 'none_or_disposal',
            selectedComplex: { complexId: EUNMA.id, name: EUNMA.name, band: '30', assetType: 'apartment' },
            priceSource: { kind: 'manual' },
          },
          opportunity: { holdYears: 5, benchmark: { kind: 'deposit', source: 'ecos' } },
          regions: { band: '30' },
          map: { bjd: FEASIBLE.bjd },
        }),
        favorites: [fav('complex', FEASIBLE.id, FEASIBLE.bjd, 0, '30'), fav('complex', EUNMA.id, EUNMA.bjd, 1, '30')],
        contactPlan: [contact(feasibleKey, BROKER.feasible), contact(eunmaKey, BROKER.eunma)],
        callPrep: {
          [callPrepKey(BROKER.feasible, feasibleKey)]: prep({ use: 'live', hasProject: false, assetType: 'apartment' }, '16억 원 안팎'),
        },
        callLogs: [
          log({ id: 'preset-baseline-1', brokerId: BROKER.eunma, complexKey: eunmaKey, askingMan: 345000, unitDong: '28', unitFloor: '9', unitFacing: '남향', areaM2: 84.43, tenant: 'none', lien: 'unknown', memo: '검토용 예시 기록', nextContactDate: '2026-11-23' }),
        ],
      };
    },
  },
  {
    id: 'hanyang7_jeonse',
    name: '한양7 전세 놓기',
    purpose: '전세 놓기·계획·사업 고시가 연결된 단지·교육 조건(초품아 + 학원 1km)을 본다. 토지거래허가 대상이라 전세 놓기로 보면 아파트 단지 색이 빨강으로 나오는 예(P32)',
    start: 'S10',
    build: () => {
      const key = `complex:${HANYANG7.id}`;
      return {
        sections: sections({
          conditions: { sizeMode: 'size', sizeBand: '30', regions: ['11680'] },
          listing: { assetTypes: ['apartment'], use: 'jeonse' },
          preferences: { education: [{ key: 'elementary', threshold: 300 }, { key: 'academy', threshold: 100 }] },
          funding: { cashMan: 300000, disposableAssetsMan: 100000, returningDepositMan: null, loanChoice: 'use', loanTypes: ['mortgage'] },
          loanCommon: { annualIncomeMan: 20000, creditScoreBand: '900+', existingMortgageMan: null, existingCreditLimitMan: null, existingOtherMan: null, monthlyOverrideOn: false },
          credit: {},
          mortgage: {
            priceMan: 520000,
            region: 'regulated',
            homes: 'none_or_disposal',
            selectedComplex: { complexId: HANYANG7.id, name: HANYANG7.name, band: '30', assetType: 'apartment' },
            priceSource: { kind: 'manual' },
          },
          opportunity: { holdYears: 5, benchmark: { kind: 'deposit', source: 'ecos' }, jeonseDepositMan: 150000 },
          regions: { band: '30' },
          map: { bjd: HANYANG7.bjd },
        }),
        favorites: [fav('complex', HANYANG7.id, HANYANG7.bjd, 0, '30')],
        contactPlan: [contact(key, BROKER.hanyang)],
        callPrep: {
          [callPrepKey(BROKER.hanyang, key)]: prep({ use: 'jeonse', hasProject: true, assetType: 'apartment' }, '52억 원 안팎'),
        },
        callLogs: [
          log({ id: 'preset-hanyang7-1', brokerId: BROKER.hanyang, complexKey: key, askingMan: 540000, unitFloor: '5', areaM2: 106.2, tenant: 'yes', tenantDepositMan: 120000, tenantEnd: '2027-08', lien: 'none', memo: '검토용 예시 기록' }),
        ],
      };
    },
  },
  {
    id: 'officetel_wolse',
    name: '오피스텔 월세',
    purpose: '오피스텔·월세 놓기·대출 없이 진행에서 오피스텔 고지와 필요 상승률을 본다',
    start: 'S11',
    build: () => {
      const key = `officetel:${SHERVILLE.id}`;
      return {
        sections: sections({
          conditions: { sizeMode: 'size', sizeBand: '10', regions: ['11680'] },
          listing: { assetTypes: ['officetel'], use: 'wolse' },
          preferences: {},
          funding: { cashMan: 30000, disposableAssetsMan: 0, returningDepositMan: null, loanChoice: 'none' },
          loanCommon: {},
          credit: {},
          mortgage: {
            priceMan: 22900,
            selectedComplex: { complexId: SHERVILLE.id, name: SHERVILLE.name, band: 'O2', assetType: 'officetel' },
            priceSource: { kind: 'manual' },
          },
          opportunity: { holdYears: 5, benchmark: { kind: 'deposit', source: 'ecos' }, wolseDepositMan: 2000, wolseRentMan: 85 },
          regions: { officetelBand: 'O2' },
          map: { bjd: SHERVILLE.bjd },
        }),
        favorites: [fav('officetel', SHERVILLE.id, SHERVILLE.bjd, 0, 'O2')],
        contactPlan: [contact(key, BROKER.yeoksam)],
        callPrep: {
          [callPrepKey(BROKER.yeoksam, key)]: prep({ use: 'wolse', hasProject: false, assetType: 'officetel' }, '2억 3천만 원 안팎'),
        },
        callLogs: [
          log({ id: 'preset-officetel-1', brokerId: BROKER.yeoksam, complexKey: key, askingMan: 23500, unitFloor: '12', areaM2: 24.6, tenant: 'yes', tenantDepositMan: 1000, tenantRentMan: 90, memo: '검토용 예시 기록' }),
        ],
      };
    },
  },
  {
    id: 'boundary',
    name: '경계값',
    purpose: '소득 0·자산 0·대출 불가·즐겨찾기 0·사무소 0에서 빈 상태와 0 나눗셈·NaN 방어를 본다',
    start: 'S01',
    build: () => ({
      sections: sections({
        conditions: { sizeMode: 'size', sizeBand: '30', regions: ['11680'] },
        listing: { assetTypes: ['apartment'], use: 'live' },
        preferences: {},
        funding: { cashMan: 0, disposableAssetsMan: 0, returningDepositMan: 0, loanChoice: 'use', loanTypes: ['mortgage', 'credit'] },
        loanCommon: { annualIncomeMan: 0, creditScoreBand: '<700', existingMortgageMan: 0, existingCreditLimitMan: 0, existingOtherMan: 0, monthlyOverrideOn: false },
        credit: { job: 'no_income', tenure: 'lt3m' },
        mortgage: { priceMan: 0, region: 'regulated', homes: 'keep_one_or_more' },
        opportunity: { holdYears: 5 },
      }),
      favorites: [],
      contactPlan: [],
      callPrep: {},
      callLogs: [],
    }),
  },
];

export const presetById = (id: PresetId): Preset => PRESETS.find((p) => p.id === id)!;

/** store를 프리셋 상태로 바꾼다(분석 입력·즐겨찾기·담은 사무소·통화 준비·통화 기록 전부). 최근 분석은 그대로 둔다 */
export function applyPresetState(p: PresetState): void {
  useAnalysisStore.setState({
    ...p.sections,
    favorites: p.favorites,
    contactPlan: p.contactPlan,
    callPrep: p.callPrep,
    callLogs: p.callLogs,
    nav: {},
    analysisId: newAnalysisId(),
    updatedAt: Date.now(),
    // P31 조건 프로필은 v8 저장값처럼 섹션에서 옮긴다(처음 쓰는 화면이 만든다)
    conditionProfile: null,
  });
}

// ── A02 새 흐름(AI 집찾기 비서) 프리셋 N1~N4(계획서 15-2). 질문 7개로 답한 값(내가 고름·확인됨) + 추론 규칙 결과 ──

export type IntakePresetId = 'N1' | 'N2' | 'N3' | 'N4';
export interface IntakePreset {
  id: IntakePresetId;
  name: string;
  /** 확인할 것(계획서 15-2) */
  check: string;
  /** 질문 밖 입력(기존 대출·금리 등) — N2는 기준 시나리오 1 섹션, 그 밖은 빈 섹션 */
  sections: () => AnalysisSections;
  profile: () => IntakeProfile;
}

const answered = (vals: Partial<IntakeValues>): IntakeProfile => {
  let p = emptyIntake(AT);
  for (const [k, v] of Object.entries(vals) as [IntakeKey, IntakeValues[IntakeKey]][]) p = setIntakeField(p, k, v as never, 'user', { at: AT });
  return applyInference(p, AT);
};

export const INTAKE_PRESETS: readonly IntakePreset[] = [
  {
    id: 'N1',
    name: '신혼 실거주',
    check: "평형 59~84㎡가 '추론됨'으로 뜨고, 확인 전에는 하드 필터에 안 쓰임",
    sections: () => emptySections(),
    profile: () =>
      answered({ use: 'live', homes: 'none', cash_band: 'c4', loan: true, income_band: 'i4', commute: { hubId: 'gangnam', minutes: 40 }, household: { kind: 'couple_kids', kids: 1, kidsAge: 'elementary' } }),
  },
  {
    id: 'N2',
    name: '갈아타기',
    check: '기존 시나리오 1과 같은 최대 매입가(구간 아래쪽 끝)',
    sections: () => PRESETS.find((p) => p.id === 'baseline')!.build().sections,
    profile: () => answered({ use: 'live', homes: 'one_sell', cash_band: 'c8', sell_band: 's4', loan: true, income_band: 'i4' }),
  },
  {
    id: 'N3',
    name: '1인 오피스텔',
    check: '오피스텔이 매물 유형에 들어감(추론)',
    sections: () => emptySections(),
    profile: () => answered({ use: 'live', homes: 'none', cash_band: 'c2', commute: { hubId: 'samseong', minutes: 30 }, household: { kind: 'single' } }),
  },
  {
    id: 'N4',
    name: '경계값',
    check: '실거주 아님(임대) → 토지거래허가 REG 빠짐 사유(추론)',
    sections: () => emptySections(),
    profile: () => answered({ use: 'rent', cash_band: 'c1', loan: false }),
  },
];

/** 처음 상태로 지우기: 입력·즐겨찾기·담은 사무소·통화 준비·통화 기록·최근 분석을 모두 비운다 */
export function clearAllState(): void {
  useAnalysisStore.setState({
    ...emptySections(),
    favorites: [],
    contactPlan: [],
    callPrep: {},
    callLogs: [],
    recent: [],
    nav: {},
    analysisId: newAnalysisId(),
    updatedAt: null,
    conditionProfile: freshConditionProfile(),
  });
}
