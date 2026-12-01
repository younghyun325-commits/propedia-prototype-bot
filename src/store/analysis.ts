/**
 * 분석 입력 상태. 브라우저 localStorage에만 저장하고 밖으로 보내지 않는다.
 * 금액 단위는 만 원. 금액 입력은 빈 값(null·없음)과 0을 구분한다.
 */
import { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createRecoveringStorage, recoveringMerge } from './recovery';
import {
  DEFAULT_ASSET_TYPES,
  DEFAULT_USE,
  LEGACY_RATE_SOURCE,
  assetViewOf,
  emptySections,
  listingAssetTypes,
  listingUse,
} from './sections';
import type { FlowState, LoanChoice, LoanType } from '../engine/flow';
import type { ScoreBand } from '../data/types';
import type { Homes, Region, Tier } from '../engine/types';
import type { AreaBand, AssetType, OfficetelBand } from '../engine/areaBand';
import type { Grade } from '../data/estimates';
import type { RegionSortKey, SortDir } from '../engine/regions';
import type { ScreenId } from '../screens';
import type { MoveIn } from '../engine/conditions/fields';
import type { ConditionProfile } from '../engine/conditions/types';
import { migrateProfileSources, type SourceMigration } from '../domain/conditionSources';
import { migrateCheckCartV18, sanitizeCheckCart, type CheckCartItem } from '../domain/checkCart';
import { migrateCheckDraftV19, sanitizeCheckDraft, type CheckDraft } from '../domain/checkDraft';
import { LEGACY_PREF_IDS, currentPrefId, isLegacyPrefKey, strongerPrefEntry } from '../domain/legacyPrefs';
import { EDUCATION_IDS } from '../config/preferences';
import { normalizeEduPrefs, type EduPref } from '../config/education';
import { DEFAULT_PURPOSE, normalizePurpose, type Purpose } from '../domain/purpose';
import { pushProfileHistory, sanitizeIntake, sanitizeProfileHistory, type IntakeProfile } from '../domain/intakeStored';
import {
  answerOk,
  cleanPurposeAnswers,
  emptyPurposeAnswers,
  questionOf,
  type PurposeAnswers,
  type QuestionKey,
  type SetPurposeKey,
  type StoredAnswer,
} from '../domain/purposeAnswers';
import {
  addFavoriteTo,
  removeFavoriteFrom,
  reorderIn,
  sanitizeFavorites,
  sanitizeInterestAsked,
  setMemoIn,
  toggleAskedIn,
  toggleFavoriteIn,
  type AddResult,
  type InterestAskedMap,
  type Favorite,
  type FavoriteInput,
  type ToggleResult,
} from './favorites';
export type { Favorite, FavoriteInput, FavoriteKind } from './favorites';
import {
  addCallLogTo,
  callPrepKey,
  sanitizeCallLogs,
  sanitizeCallPrep,
  sanitizeContactPlan,
  toggleContactIn,
  type CallLog,
  type CallPrepEntry,
  type CallPrepMap,
  type ContactPlanItem,
} from './contacts';
export type { CallLog, CallPrepEntry, ContactPlanItem } from './contacts';
import {
  REGIONS,
  ROOMS,
  SIZE_BANDS,
  labelOf,
  type CompareWith,
  type Job,
  type Rooms,
  type SizeBand,
  type Tenure,
} from '../config/options';

export const ANALYSIS_STORAGE_KEY = 'propedia-analysis-v1';
/** 최근 분석 최대 개수 */
export const RECENT_MAX = 5;

/**
 * S01 매물 조건(평형·관심 지역·선호 조건).
 * P12: 거래 방식은 '매매' 고정 문구라 저장하지 않는다. 매물 유형·활용 방식은 listing 섹션.
 */
export interface ConditionsInput {
  /** 평형으로 고를지 방 수로 고를지(Segmented) */
  sizeMode?: 'size' | 'rooms';
  sizeBand?: SizeBand;
  /** 방 수는 평형으로 바꾸지 않고 따로 둔다 */
  rooms?: Rooms;
  /** 시군구 코드 */
  regions?: string[];
  /** config/preferences.ts의 id(교육 항목 제외, 교육은 preferences.education) */
  preferences?: string[];
  /** P31 관심 동(법정동 10자리). 비어 있으면 강남구 전체 */
  dongs?: string[];
  /** P31 입주·매입 시기(참고, 계산에 안 씀) */
  moveIn?: MoveIn;
}

/**
 * P12 A-1 매물 유형·활용 방식. 매물 조건 화면(S01)에서만 입력하고 다른 화면은 읽기만 한다.
 * 읽을 때는 listingAssetTypes·listingUse(기본값 ['apartment']·'live')를 쓴다.
 */
export interface ListingInput {
  /** 1개 이상. 비어 있으면 S01 "다음"이 막힌다 */
  assetTypes?: AssetType[];
  /** 매수 후 실거주 / 전세 놓기 / 월세 놓기 */
  use?: UseKind;
}

/** P12 C-1·P17 B-3 선호 조건 중 교육 항목. 고른 항목과 기준(직선거리 m 또는 학원 수)을 함께 저장한다 */
export interface PreferencesInput {
  /** 교육 인프라(config/education.ts EDU_KEYS, 초품아 포함). P17 v7: {key, threshold}[](옛 문자열 배열은 기본 기준으로) */
  education?: EduPref[];
  /** P19 A-3 학원 수에서 독서실·직업기술 제외(기본 꺼짐). S13·S16 학원 구성 보기의 스위치, 학원 조건 판정·지도 단지 색에 반영 */
  academyExclude?: boolean;
  /** P31 선호 조건 단계: '있으면 좋음'인 항목만 저장(없으면 '꼭'). 지역 판정은 '꼭'만 셈 */
  levels?: Record<string, 'nice'>;
  /** P47 D119 '역 가까움' 기준(m, config/station.ts 칩 — 화면 기본값 500). 없으면 기본값 */
  stationM?: number;
  /** P47 D121 옛 역 조건(5분·10분)을 옮겼다는 안내를 아직 안 봤음(보거나 [바꾸기]를 누르면 지움) */
  stationMigrated?: boolean;
}

/** P12 A-3 화면 이동 보조: "매물 조건에서 바꾸기"로 S01에 간 뒤 돌아갈 화면 */
export interface NavState {
  returnTo?: ScreenId;
}

/** S02 투자 가능 재산·대출 여부 */
export interface FundingInput {
  /** P31 보유 자산(합계) 직접 값(질문 3개·조건 칩). 있으면 세부의 합보다 먼저 쓴다(engine/conditions/fields assetsTotalOf) */
  totalAssetsMan?: number | null;
  cashMan?: number | null;
  disposableAssetsMan?: number | null;
  returningDepositMan?: number | null;
  /** 대출을 함께 볼지: 'use' 함께 보기, 'none' 대출 없이. 화면 경로(engine/flow.ts)를 정한다. */
  loanChoice?: LoanChoice;
  /** 함께 볼 대출 종류. 비어 있거나 'unknown'(아직 모르겠어요)이면 둘 다로 본다. */
  loanTypes?: LoanType[];
  /** P15 S09 자금 구성 도우미 입력(검토 가격 직접 입력·조건·접힘) */
  mix?: FundingMixInputs;
  /** P15 도우미에서 고른 행(S10·S11이 이 대출로 계산). 고른 행이 표에서 사라져도 지우지 않는다(배너) */
  chosen?: FundingChosen | null;
  /**
   * P46 "대출 더해 보기"(색 기준 패널·내 조건 패널이 같은 칸): 파랑(대출을 더하면 맞아요) 계산의 대출 금액.
   * 'auto' = 집값 기준(연소득이 있으면 소득 반영) 추정, 'fixed' = fixedMan 그대로. 이 브라우저에만 저장(링크·연결 코드·MCP로 나가지 않음).
   */
  loanEstimate?: { mode: 'auto' | 'fixed'; fixedMan?: number | null } | null;
}

/** P15 자금 구성 도우미 화면 입력(이 브라우저에만 저장) */
export interface FundingMixInputs {
  /** 검토 가격 직접 입력(비우면 S06 시세 → S09 최대 매입가) */
  priceMan?: number | null;
  /** 월 상환은 n만 원까지 */
  maxMonthlyPayment?: number | null;
  /** 비상금: 월 생활비 × 개월 */
  livingCostMonthly?: number | null;
  bufferMonths?: number | null;
  /** 접었는지(처음 방문은 펼침) */
  collapsed?: boolean;
}

/** P15 도우미에서 고른 자금 구성 */
export interface FundingChosen {
  mortgage: number;
  credit: number;
  priceBasis: 'manual' | 's06' | 's09_max';
  price: number;
  /** ISO 시각 */
  chosenAt: string;
}

/** S03 대출 공통 정보 */
export interface LoanCommonInput {
  annualIncomeMan?: number | null;
  creditScoreBand?: ScoreBand;
  /** 빈 값은 0으로 본다 */
  existingMortgageMan?: number | null;
  /** 신용대출 + 마이너스통장 약정 한도 합계 */
  existingCreditLimitMan?: number | null;
  existingOtherMan?: number | null;
  /** 월 상환액 직접 입력 토글 */
  monthlyOverrideOn?: boolean;
  monthlyPaymentMan?: number | null;
}

/** S05 신용대출 정보(저장만, 계산에는 쓰지 않는다) */
export interface CreditInfoInput {
  job?: Job;
  tenure?: Tenure;
}

/** S06 주택담보대출 정보 */
/** S06에서 고른 관심 단지(S13 지도 연결에서 쓴다) */
export interface SelectedComplex {
  complexId: string;
  name: string;
  /** 아파트 평형대 또는 오피스텔 면적 구간(O1~O4) */
  band: AreaBand | OfficetelBand;
  /** P10 B-6 오피스텔이면 'officetel'(없으면 아파트) */
  assetType?: AssetType;
}

/** 주택 시세 칸 값의 출처(칩 문구) */
export type PriceSource =
  | {
      kind: 'estimate';
      grade: Grade;
      baseMonth: string;
      lowMan: number;
      highMan: number;
      /** 층을 반영했으면 그 층(P6.1). 없으면 중간층 기준 */
      floor?: number | null;
    }
  | { kind: 'trade'; contractDate: string }
  | { kind: 'manual' }
  | { kind: 'no_estimate' };

export interface MortgageInfoInput {
  priceMan?: number | null;
  region?: Region;
  homes?: Homes;
  /** 만 34세 이하(저장만) */
  youthUnder34?: boolean;
  selectedComplex?: SelectedComplex | null;
  priceSource?: PriceSource | null;
  /** 고른 단지에서 살 층(선택). 비우면 중간층 기준 추정 */
  unitFloor?: number | null;
}

/** S07·S08 상품 선택과 금융권 탭 */
export interface SelectedProductsInput {
  credit?: string | null;
  mortgage?: string | null;
  creditTier?: Tier;
  mortgageTier?: Tier;
  /** S07 목록에 마이너스통장(overdraft)·기타 유형 포함. 기본은 일반신용대출만 */
  includeOverdraft?: boolean;
}

/** S10 예금 금리 선택: ECOS 저축성수신 / 은행 정기예금 12개월 중앙값 / 상위 5개 / 직접 입력(P8 A-3 은행권만) */
export type DepositRateSource = 'ecos' | 'finlife_median_bank' | 'finlife_top5_bank' | 'manual';
/**
 * P16 S10 비교 기준 선택(값이 아니라 선택만 저장한다. 금리·연평균은 화면을 열 때 rates.json·indices.json에서 읽는다).
 * 예금 탭: 위 네 가지 / 주가지수 탭: 지수 × 기간(3·5·10년, 기본 5년)
 */
export type BenchmarkChoice =
  | { kind: 'deposit'; source: DepositRateSource }
  | {
      kind: 'index';
      series: 'kospi' | 'sp500_krw' | 'sp500_usd';
      years: 3 | 5 | 10;
      /** P17 A-1 KOSPI 5년 연평균의 과거 중앙값(indices.json rolling5.median). 없으면 cagr[years] */
      basis?: 'rolling5_median';
    };
/** 활용 방식 */
export type UseKind = 'live' | 'jeonse' | 'wolse';
/** 기준 가격: S06에서 입력한 시세 / S09 최대 시세 */
export type PriceBasis = 'entered' | 'max';

/** S04 비교 기준(compareWith), S10 기회비용 조건 */
export interface OpportunityInput {
  compareWith?: CompareWith[];
  /** 보유기간(년, 1~30). 비우면 5년 */
  holdYears?: number | null;
  /** P16 비교 기준(v6에서 옛 rateSource를 { kind: 'deposit' }로 옮김) */
  benchmark?: BenchmarkChoice;
  /** P16 마지막으로 고른 예금 선택지(주가지수 탭일 때 S11 표 예금 행에 쓴다) */
  depositSource?: DepositRateSource;
  /** 직접 입력 예금 금리(연 %, 3.5 = 3.5%) */
  manualRatePct?: number | null;
  /** 전세: 받을 보증금 */
  jeonseDepositMan?: number | null;
  /** 월세: 보증금(필수)·월세(선택) */
  wolseDepositMan?: number | null;
  wolseRentMan?: number | null;
  /** 연 보유세(재산세+종부세, 선택) */
  holdingTaxMan?: number | null;
  /** 기타 연 비용(선택) */
  otherCostMan?: number | null;
  /** 어느 가격으로 계산할지(목업 S10 "어느 가격을 기준으로 볼까요?") */
  priceBasis?: PriceBasis;
}

/** S09 계산에 쓴 가정(사용자가 바꾼 값만). 없으면 기본값(최신 금리·규칙 가정)을 쓴다. */
export interface AssumptionsInput {
  /** 주담대 기본 금리(연 %, 4.5 = 4.5%) */
  mortgageRatePct?: number | null;
  mortgageTermMonths?: number | null;
}

/** P8 S12 지역 목록 화면 선택(평형대·정렬·필터). 저장은 이 브라우저(localStorage)에만 */
export interface RegionsViewInput {
  /** 평형대 칩. 비우면 S06 고른 단지 평형대 → 30평대. P31: 여러 개면 bands에 두고 band는 S12 표 기준(첫 값) */
  band?: AreaBand;
  /** P31 조건 평형대 여러 개(2개 이상일 때만) */
  bands?: AreaBand[];
  /** P31 오피스텔 면적 구간 여러 개(2개 이상일 때만) */
  officetelBands?: OfficetelBand[];
  /** P31 가격 기준(최대 매입가·보유 자산)을 고정한 값. 없으면 자료로 계산 */
  limitOverrideMan?: number | null;
  sortKey?: RegionSortKey;
  sortDir?: SortDir;
  /** 계획·사업 고시가 있는 동만 */
  gosiOnly?: boolean;
  /** 조건 맞는 단지가 있는 동만(기본 켬) */
  matchesOnly?: boolean;
  /** 등급 A·B만 셈 */
  gradeABOnly?: boolean;
  /** 오피스텔 면적 구간 칩(O1~O4). 비우면 O2 */
  officetelBand?: OfficetelBand;
  /** 아파트·오피스텔(유형 둘) 표 필터 */
  combinedGrade?: 'A' | 'B' | 'C' | 'all';
  combinedBjd?: string | 'all';
  /** P11 A-4 열 선택(늘 보이는 열 제외, src/lib/regionColumns.ts). 비우면 기본 열 */
  columns?: string[];
  /** P17 B-4 동 펼침 단지 목록의 교육 열(src/lib/educationView.ts). 비우면 고른 교육 항목의 열만 */
  eduColumns?: string[];
}

/** P13 S13 동네 지도: 마지막으로 본 법정동(사이드바로 들어올 때 이 동). v4 migrate가 옛 regions.mapBjd를 옮긴다 */
export interface MapViewInput {
  bjd?: string;
}

/** S12·S13 표시 방식: listing.assetTypes가 하나면 그 유형, 둘이면 'both'(아파트·오피스텔) */
export type RegionsAssetView = 'apartment' | 'officetel' | 'both';

export interface AnalysisSections {
  conditions: ConditionsInput;
  listing: ListingInput;
  preferences: PreferencesInput;
  funding: FundingInput;
  loanCommon: LoanCommonInput;
  credit: CreditInfoInput;
  mortgage: MortgageInfoInput;
  selectedProducts: SelectedProductsInput;
  opportunity: OpportunityInput;
  assumptions: AssumptionsInput;
  regions: RegionsViewInput;
  map: MapViewInput;
}

export type SectionKey = keyof AnalysisSections;

export interface RecentAnalysis {
  id: string;
  label: string;
  /** 저장 시각(epoch ms) */
  savedAt: number;
  sections: AnalysisSections;
}

export interface AnalysisState extends AnalysisSections {
  /** P12 A-3 돌아갈 화면(분석 입력이 아니라 최근 분석 스냅샷에 넣지 않는다) */
  nav: NavState;
  setReturnTo: (id: ScreenId | undefined) => void;
  /** 지금 분석의 id(최근 분석 스냅샷을 같은 분석끼리 묶는다) */
  analysisId: string;
  /** 마지막 저장 시각(epoch ms). 저장 전이면 null. */
  updatedAt: number | null;
  recent: RecentAnalysis[];
  setSection: <K extends SectionKey>(section: K, patch: Partial<AnalysisSections[K]>) => void;
  /** 입력을 모두 지우고 새 분석을 시작한다. 최근 분석은 남긴다. */
  reset: () => void;
  /** 지금 상태를 최근 분석에 저장(같은 분석이면 갱신). 최대 RECENT_MAX개. */
  saveRecent: (now?: number) => void;
  /** 최근 분석 스냅샷으로 복원 */
  restoreRecent: (id: string) => boolean;
  /** P14 C-1 즐겨찾기(분석 입력이 아니라 최근 분석 스냅샷·새 분석에 상관없이 남는다) */
  favorites: Favorite[];
  addFavorite: (input: FavoriteInput) => AddResult;
  removeFavorite: (key: string) => void;
  toggleFavorite: (input: FavoriteInput) => ToggleResult;
  setMemo: (key: string, memo: string) => void;
  reorder: (key: string, delta: -1 | 1) => void;
  /** P18 S15 연락할 곳(즐겨찾기 key × 사무소). 즐겨찾기처럼 새 분석과 상관없이 남는다 */
  contactPlan: ContactPlanItem[];
  toggleContact: (complexKey: string, brokerId: string) => void;
  /** P18 S16 통화 준비 입력(key = brokerId_complexKey) */
  callPrep: CallPrepMap;
  saveCallPrep: (brokerId: string, complexKey: string, entry: Omit<CallPrepEntry, 'updatedAt'>) => void;
  /** P18 S17 통화 기록(최대 300건) */
  callLogs: CallLog[];
  addCallLog: (log: CallLog, dropOldest?: boolean) => 'added' | 'full';
  updateCallLog: (log: CallLog) => void;
  removeCallLog: (id: string) => void;
  /** P18 F-3 전부 지우기: callLogs·callPrep·contactPlan·(P43) interestAsked(즐겨찾기는 남김) */
  clearContacts: () => void;
  /** P43 E 대화 준비 카드 "물어봤음"(관심 단지 key → 질문 id). 즐겨찾기처럼 새 분석과 상관없이 남는다 */
  interestAsked: InterestAskedMap;
  toggleInterestAsked: (complexKey: string, questionId: string) => void;
  /**
   * P31 조건 프로필(값 + 출처 + 잠금 + 이력). 값은 섹션과 같게 맞춘다(계산 원본은 섹션).
   * null = 아직 옮기기 전(v8 저장값·프리셋): 처음 쓰는 화면이 lib/conditionProfileStore ensureProfile로 섹션에서 만든다
   * (첫 화면 묶음에 엔진·zod를 넣지 않으려고 store는 저장만 한다).
   */
  conditionProfile: ConditionProfile | null;
  /**
   * P53 D177 목적(분석 조건 — 화면 취향이 아님). 신호등 판정에 쓰지 않는다(D171). 기본 unset.
   * 공유 링크·MCP 조건 링크로만 나간다(그 밖 어디로도 보내지 않음).
   */
  purpose: Purpose;
  /** P53 D176 사용자가 활용 방식(listing.use)을 직접 고른 적이 있는가. 저장하되 링크로는 보내지 않는다 */
  pathTouchedByUser: boolean;
  /** 목적만 바꾼다(활용 방식 미리 고르기는 lib/purposeStore setPurposeWithPreselect) */
  setPurpose: (p: Purpose) => void;
  markPathTouched: () => void;
  /**
   * P56 D194 목적별 "더 알려 주기" 답(목적마다 따로 — 목적을 바꿨다 돌아와도 남음). **이 기기에만** — 공유 링크·조건 프로필에 넣지 않는다.
   * 판정·경로·칩을 바꾸지 않는다(문장만 고름, domain/purposeAnswers).
   */
  purposeAnswers: PurposeAnswers;
  /** 답 하나 넣기(null = 지우기). 틀린 키·값이면 아무것도 안 바꾸고 false */
  setPurposeAnswer: (p: SetPurposeKey, key: QuestionKey, value: StoredAnswer | null) => boolean;
  /**
   * A02 새 흐름 조건 프로필의 새 칸(현금·소득 구간·대출 의향·지금 집·통근·가구·입주 연-월 + 추론 값). 같은 칸(활용 방식·집 종류·평형·꼭 조건)은
   * conditionProfile에서 읽는다(domain/intakeProfile). 돈은 구간 id만(원값 없음). 이 기기에만 — 링크·연결 코드·MCP로 나가지 않는다(D276).
   */
  profile: IntakeProfile | null;
  /** A02 F 프로필이 바뀔 때마다 이전 프로필(최대 20개, 오래된 것부터 버림) */
  profileHistory: IntakeProfile[];
  /** 프로필을 바꾼다(이전 값은 profileHistory 맨 앞으로) */
  setIntakeProfile: (next: IntakeProfile | null) => void;
  /** A05-2 확인 담기(최대 5곳, 이 기기에만 — domain/checkCart). 돈 값 없음 */
  checkCart: CheckCartItem[];
  setCheckCart: (next: CheckCartItem[]) => void;
  /** A09a-2 확인 요청 임시 저장(단계·끈 질문·스위치, 이 기기에만 — domain/checkDraft). 돈 값·대본 글 없음 */
  checkDraft: CheckDraft | null;
  setCheckDraft: (next: CheckDraft | null) => void;
}

// P41 B-3: 기본값·읽기 도우미는 store/sections.ts(순수, 서버 함수도 씀)에 두고 여기서 다시 내보낸다
export { DEFAULT_ASSET_TYPES, DEFAULT_USE, LEGACY_RATE_SOURCE, emptySections, listingAssetTypes, listingUse, assetViewOf };

const SECTION_KEYS = Object.keys(emptySections()) as SectionKey[];

/** 분석 id(uuid v4). "새 분석 시작" 때 새로 만들고, 최근 분석을 복원하면 그 id를 이어 쓴다. */
export function newAnalysisId(): string {
  return crypto.randomUUID();
}

export function pickSections(s: AnalysisSections): AnalysisSections {
  const out = emptySections();
  for (const k of SECTION_KEYS)
    (out as unknown as Record<string, unknown>)[k] = structuredClone(s[k] ?? {});
  return out;
}

const isDefaultListing = (l: ListingInput | undefined) =>
  !l ||
  ((l.use === undefined || l.use === DEFAULT_USE) &&
    (l.assetTypes === undefined ||
      (l.assetTypes.length === 1 && l.assetTypes[0] === DEFAULT_ASSET_TYPES[0])));

/** 입력이 하나도 없는지(모든 섹션이 빈 값, listing은 기본값이면 빈 값으로 본다) */
export function hasAnyInput(s: AnalysisSections): boolean {
  return SECTION_KEYS.some((k) =>
    k === 'listing'
      ? !isDefaultListing(s.listing)
      : Object.values((s[k] ?? {}) as Record<string, unknown>).some(
          (v) => v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0),
        ),
  );
}

/** persist 버전. v3(P12): listing·preferences 섹션, 옛 키 삭제. v4(P13): regions.mapBjd → map.bjd. v5(P14): favorites. v6(P16): opportunity.rateSource → benchmark. v7(P17): preferences.education 문자열 배열 → {key, threshold}[]. v8(P18): contactPlan·callPrep·callLogs(없으면 빈 값). v9(P31): conditionProfile(v8 이하는 null = 섹션에서 옮기기 전). v10(P40): 조건 출처 5가지(domain/conditionSources — 옛 출처 값을 옮김, 값은 그대로). v11(P42d): 조건 값 옆 AI 추론 까닭 why(옛 값에는 없음 — 형식이 틀린 why만 지움). v12(P43): interestAsked(대화 준비 "물어봤음", 옛 값에는 없어 빈 값 — 관심 단지·연락 준비 값은 그대로). v13(P46): 꺼 둔 규칙 'no-loan'이 정한 '해당 없음' 칸만 빈 칸으로(loanChoice·사람이 정한 칸은 그대로). v14(P47): 옛 역 조건(5분·10분) → '역 가까움' 500m(강도 보존, 안내 한 번). v15(P53 D177): 목적 purpose(옛 값은 unset)·pathTouchedByUser(옛 활용 방식이 기본값과 다르면 true). v16(P56 D194): purposeAnswers(옛 값은 빈 객체, 틀린 값은 조용히 버림). v17(A02 D277): 새 흐름 profile·profileHistory(옛 값에는 없어 null·빈 목록 — 기존 값은 모두 그대로, 같은 칸의 확인 여부는 읽을 때 출처로 정함). v18(A05-2): checkCart 확인 담기(옛 값에는 없어 빈 목록 — 기존 값은 모두 그대로). v19(A09a-2): checkDraft 확인 요청 임시 저장(옛 값에는 없어 null — 기존 값은 모두 그대로) */
export const ANALYSIS_STORE_VERSION = 19;

/** A02 v16 → v17: profile은 null·profileHistory는 빈 목록. v17 이상은 형식만 정리(틀린 칸·원값은 조용히 버림) */
export function migrateIntakeV17(state: Loose, version: number): { profile: IntakeProfile | null; profileHistory: IntakeProfile[] } {
  if (version < 17) return { profile: null, profileHistory: [] };
  return { profile: sanitizeIntake(state.profile), profileHistory: sanitizeProfileHistory(state.profileHistory) };
}

/** 오늘(연·월) — 지금 집 산 때 범위 검사(미래 연·월 불가) */
export function thisYearMonth(now: Date = new Date()): { year: number; month: number } {
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

/** P56 v15 → v16: 옛 값은 빈 객체. v16 이상도 형식을 정리(틀린 목적·질문 키·답 종류는 조용히 버림 — 경고 띠 없음) */
export function migratePurposeAnswersV16(state: Loose, version: number, today = thisYearMonth()): PurposeAnswers {
  return version < 16 ? emptyPurposeAnswers() : cleanPurposeAnswers(state.purposeAnswers, today);
}

/** P53 v14 → v15: 목적은 unset, 활용 방식이 기본값(실거주)과 다르면 사용자가 고른 것으로 본다. v15 이상은 형식만 정리(틀린 목적 → unset, 조용히) */
export function migratePurposeV15(state: Loose, version: number): { purpose: Purpose; pathTouchedByUser: boolean } {
  if (version < 15) {
    const use = obj(state.listing).use;
    return { purpose: DEFAULT_PURPOSE, pathTouchedByUser: typeof use === 'string' && use !== DEFAULT_USE };
  }
  return { purpose: normalizePurpose(state.purpose), pathTouchedByUser: state.pathTouchedByUser === true };
}

/** P40 v9 → v10 출처 옮기기 결과(개발 로그·테스트용). 알 수 없는 출처는 값을 지우지 않고 출처만 llm */
export let lastSourceMigration: SourceMigration | null = null;

/** P31 새로 시작한 분석의 빈 프로필(옮김 기록 없이 섹션에서 채운다). 엔진 import 없이 모양만 */
export const freshConditionProfile = (): ConditionProfile => ({
  fields: {},
  history: [],
  suggestions: [],
  lastCount: null,
  quickStart: null,
});

type Loose = Record<string, unknown>;
const obj = (x: unknown): Loose => (x && typeof x === 'object' ? { ...(x as Loose) } : {});

/**
 * P12 A-1·C-2 옛 섹션 묶음(v2) → v3. 순수 함수.
 *   opportunity.use → listing.use, regions.assetType('apartment'|'officetel'|'both') → listing.assetTypes.
 *   값이 없으면 기본값 ['apartment']·'live'. conditions.preferences의 교육 항목(초품아) → preferences.education.
 *   지우는 키: opportunity.use, regions.assetType·combinedType, conditions.exclusions·dealType·propertyType.
 */
export function migrateSectionsV2(old: unknown, educationIds: readonly string[]): AnalysisSections {
  const o = obj(old);
  const out = emptySections() as unknown as Record<string, Loose>;
  for (const k of SECTION_KEYS) if (k in o) out[k] = obj(o[k]);
  const opp = out.opportunity!;
  const reg = out.regions!;
  const cond = out.conditions!;
  const use = opp.use;
  const at = reg.assetType;
  const assetTypes: AssetType[] =
    at === 'officetel'
      ? ['officetel']
      : at === 'both'
        ? ['apartment', 'officetel']
        : [...DEFAULT_ASSET_TYPES];
  out.listing = {
    assetTypes,
    use: use === 'jeonse' || use === 'wolse' || use === 'live' ? use : DEFAULT_USE,
  };
  const prefs = Array.isArray(cond.preferences) ? (cond.preferences as string[]) : null;
  const edu = (prefs ?? []).filter((id) => educationIds.includes(id));
  out.preferences = edu.length ? { education: edu } : {};
  delete opp.use;
  delete reg.assetType;
  delete reg.combinedType;
  delete cond.exclusions;
  delete cond.dealType;
  delete cond.propertyType;
  if (prefs) cond.preferences = prefs.filter((id) => !educationIds.includes(id));
  return out as unknown as AnalysisSections;
}

/** P13 v3 → v4: regions.mapBjd → map.bjd(순수 함수) */
export function migrateSectionsV3(old: unknown): AnalysisSections {
  const o = obj(old);
  const out = emptySections() as unknown as Record<string, Loose>;
  for (const k of SECTION_KEYS) if (k in o) out[k] = obj(o[k]);
  const reg = out.regions!;
  const map = out.map!;
  if (typeof reg.mapBjd === 'string' && !map.bjd) map.bjd = reg.mapBjd;
  delete reg.mapBjd;
  return out as unknown as AnalysisSections;
}

/** P16 v5 → v6: opportunity.rateSource('ecos'|… 옛 1·2금융권 키 포함) → benchmark { kind: 'deposit', source }(순수 함수) */
export function migrateSectionsV5(old: unknown): AnalysisSections {
  const o = obj(old);
  const opp = obj(o.opportunity);
  if (!opp.benchmark && typeof opp.rateSource === 'string') {
    const src = LEGACY_RATE_SOURCE[opp.rateSource] ?? opp.rateSource;
    if (['ecos', 'finlife_median_bank', 'finlife_top5_bank', 'manual'].includes(src))
      opp.benchmark = { kind: 'deposit', source: src };
    if (['ecos', 'finlife_median_bank', 'finlife_top5_bank', 'manual'].includes(src))
      opp.depositSource = src;
  }
  delete opp.rateSource;
  return { ...o, opportunity: opp } as unknown as AnalysisSections;
}

/** P17 v6 → v7: preferences.education(옛 id 배열) → {key, threshold}[](기본 기준). 비교 기준(benchmark) 등 다른 값은 그대로 */
export function migrateSectionsV6(old: unknown): AnalysisSections {
  const o = obj(old);
  const prefs = obj(o.preferences);
  if ('education' in prefs) prefs.education = normalizeEduPrefs(prefs.education);
  return { ...o, preferences: prefs } as unknown as AnalysisSections;
}

/**
 * persist migrate(순수 함수): v1 버림, v2 → … → v7, v8은 연락 준비 필드만 더한다(지금 상태와 최근 분석 스냅샷 모두).
 * v9(P31): 섹션은 그대로 두고 conditionProfile을 null로(= 옮기기 전). 처음 쓰는 화면이 섹션에서 프로필을 만든다
 * (lib/conditionProfileStore ensureProfile → engine/conditions/profile profileFromSections, 이력 "이전 저장값을 새 형식으로 옮겼어요" 한 묶음).
 */
export function migrateAnalysisState(
  persisted: unknown,
  version: number,
  educationIds: readonly string[] = EDUCATION_IDS,
): Loose {
  const out7 = migrateToV7(persisted, version, educationIds);
  // P47 v13 → v14: 옛 역 조건(5분·10분) → '역 가까움' 500m(지금 상태와 최근 분석 스냅샷 모두)
  const out = version >= 14 ? out7 : migrateStationSectionsV14(out7, true);
  if (version < 14 && Array.isArray(out.recent))
    out.recent = (out.recent as Loose[]).map((r) => (r && typeof r === 'object' && r.sections && typeof r.sections === 'object' ? { ...r, sections: migrateStationSectionsV14(r.sections as Loose, false) } : r));
  return {
    ...out,
    ...migratePurposeV15(out, version),
    purposeAnswers: migratePurposeAnswersV16(out, version),
    ...migrateIntakeV17(out, version),
    checkCart: migrateCheckCartV18(out, version),
    checkDraft: migrateCheckDraftV19(out, version),
    contactPlan: sanitizeContactPlan(out.contactPlan),
    callPrep: sanitizeCallPrep(out.callPrep),
    callLogs: sanitizeCallLogs(out.callLogs),
    interestAsked: sanitizeInterestAsked(out.interestAsked),
    conditionProfile: migrateProfileV14(
      migrateProfileV13(
        migrateProfileV11(
          migrateProfileV10(version >= 9 && out.conditionProfile && typeof out.conditionProfile === 'object' ? out.conditionProfile : null, version),
          version,
        ),
        version,
      ),
      version,
    ),
  };
}

/**
 * P47 v13 → v14(D121) 섹션: conditions.preferences의 옛 역 id(station_5min·station_10min) → station_near 하나.
 * '있으면 좋음'(levels)은 옛 id 중 하나라도 '꼭'(levels에 없음)이면 '꼭', 모두 '있으면 좋음'이면 '있으면 좋음'.
 * 기준은 기본 500m(분 → 미터 대응표 없음). 옮겼으면 notice가 참일 때 preferences.stationMigrated(한 번 안내).
 */
export function migrateStationSectionsV14(s: Loose, notice: boolean): Loose {
  const cond = s.conditions && typeof s.conditions === 'object' ? (s.conditions as Loose) : null;
  const prefs = Array.isArray(cond?.preferences) ? (cond!.preferences as unknown[]).filter((x): x is string => typeof x === 'string') : null;
  if (!cond || !prefs) return s;
  const old = prefs.filter((id) => LEGACY_PREF_IDS[id]);
  if (!old.length) return s;
  const p = s.preferences && typeof s.preferences === 'object' ? { ...(s.preferences as Loose) } : {};
  const levels = p.levels && typeof p.levels === 'object' ? { ...(p.levels as Record<string, unknown>) } : {};
  const anyMust = old.some((id) => levels[id] !== 'nice');
  const next = [...new Set(prefs.map(currentPrefId))];
  for (const id of old) delete levels[id];
  if (!anyMust) levels[STATION_ID] = 'nice';
  else delete levels[STATION_ID];
  if (Object.keys(levels).length) p.levels = levels;
  else delete p.levels;
  if (notice) p.stationMigrated = true;
  return { ...s, conditions: { ...cond, preferences: next }, preferences: p };
}

/** P47 v13 → v14(D121) 조건 프로필: 'pref.station_5min'·'pref.station_10min' 칸 → 'pref.station_near'(더 강한 값, 출처는 그 칸 그대로) */
export function migrateProfileV14(profile: unknown, version: number): unknown {
  if (profile === null || version >= 14 || typeof profile !== 'object') return profile;
  const p = profile as Loose;
  if (!p.fields || typeof p.fields !== 'object') return profile;
  const fields = { ...(p.fields as Loose) };
  const olds = Object.keys(fields).filter(isLegacyPrefKey);
  if (!olds.length) return profile;
  let merged: { value: unknown } | undefined;
  for (const k of olds) {
    const f = fields[k] as { value: unknown } | undefined;
    if (f && typeof f === 'object') merged = strongerPrefEntry(merged, f);
    delete fields[k];
  }
  const key = `pref.${STATION_ID}`;
  if (merged) fields[key] = strongerPrefEntry(fields[key] as { value: unknown } | undefined, merged);
  return { ...p, fields };
}
const STATION_ID = 'station_near';

/**
 * P46 v12 → v13(D112): 꺼 둔 규칙 'no-loan'('대출 없이 봄' → 대출 칸 해당 없음)이 정했던 칸(출처 derived·calcRef rule:no-loan·na)만
 * 빈 칸으로 푼다(값 null, 출처 기본값). 사람이 정한 칸(user·said·llm)과 funding.loanChoice 값은 건드리지 않는다(옛 값 보존).
 * 섹션은 바꾸지 않는다(규칙은 섹션에 쓰지 않았음).
 */
/** domain/deriveConditions RETIRED_RULE_IDS와 같다(store는 첫 화면 묶음이라 엔진·조건 양식을 가져오지 않는다 — tests/p46-no-loan-question이 같음을 본다) */
export const V13_RETIRED_RULE_IDS: readonly string[] = ['no-loan'];
const RETIRED_RULE_IDS = V13_RETIRED_RULE_IDS;
export function migrateProfileV13(profile: unknown, version: number): unknown {
  if (profile === null || version >= 13 || typeof profile !== 'object') return profile;
  const p = profile as Loose;
  if (!p.fields || typeof p.fields !== 'object') return profile;
  let freed = 0;
  const fix = (f: unknown): unknown => {
    if (!f || typeof f !== 'object') return f;
    const x = f as Loose;
    const ref = typeof x.calcRef === 'string' ? x.calcRef : '';
    if (x.source !== 'derived' || !RETIRED_RULE_IDS.some((id) => ref === `rule:${id}`)) return f;
    freed += 1;
    const rest: Loose = { ...x, value: null, source: 'default', locked: false, confirmed: false };
    delete rest.na;
    delete rest.calcRef;
    delete rest.derivedFrom;
    delete rest.basis;
    delete rest.why;
    return rest;
  };
  const fields = Object.fromEntries(Object.entries(p.fields as Loose).map(([k, f]) => [k, fix(f)]));
  lastV13Freed = freed;
  // 푼 칸이 없으면 같은 객체(다시 만들지 않음)
  return freed ? { ...p, fields } : profile;
}
/** 마지막 v13 옮기기에서 푼 칸 수(테스트·보고용) */
export let lastV13Freed = 0;

/**
 * P42d v10 → v11: 조건 값 옆 why(AI 추론 까닭). 옛 값에는 why가 없어 값·출처는 그대로이고, 형식이 틀린 why(문자열 아님·60자 넘음·
 * 사용자가 고른 값·답에서 정함·기본값에 붙은 것)만 지운다. v8 이하는 v9 단계에서 null이라 그대로 null.
 */
export function migrateProfileV11(profile: unknown, version: number): unknown {
  if (profile === null || version >= 11 || typeof profile !== 'object') return profile;
  const p = profile as Loose;
  const fix = (f: unknown): unknown => {
    if (!f || typeof f !== 'object' || !('why' in (f as Loose))) return f;
    const x = f as Loose;
    const ok = typeof x.why === 'string' && x.why.length > 0 && x.why.length <= 60 && (x.source === 'said' || x.source === 'llm');
    if (ok) return f;
    const rest: Loose = { ...x };
    delete rest.why;
    return rest;
  };
  const fields = p.fields && typeof p.fields === 'object' ? Object.fromEntries(Object.entries(p.fields as Loose).map(([k, f]) => [k, fix(f)])) : p.fields;
  return { ...p, fields };
}

/** P40 v9 → v10: 옛 출처 값(user_edited 등)을 0-C 5가지로. v8 이하는 null(섹션에서 처음 만들 때 새 출처로 만든다) */
function migrateProfileV10(profile: unknown, version: number): unknown {
  if (profile === null || version >= 10) return profile;
  const r = migrateProfileSources(profile);
  lastSourceMigration = r.tally;
  if (r.tally.unknown > 0 && import.meta.env?.DEV)
    console.info(`[P40 v10] 알 수 없는 조건 출처 ${r.tally.unknown}개를 'AI가 추론'으로 옮겼어요(값은 그대로)`);
  return r.profile;
}

function migrateToV7(
  persisted: unknown,
  version: number,
  educationIds: readonly string[] = EDUCATION_IDS,
): Loose {
  if (
    version >= 7 ||
    version < 2 ||
    !persisted ||
    typeof persisted !== 'object'
  )
    return migrateToV5(persisted, version, educationIds);
  const p = version >= 5 ? (persisted as Loose) : migrateToV5(persisted, version, educationIds);
  const up = (x: unknown) => migrateSectionsV6(version >= 6 ? x : migrateSectionsV5(x));
  const recent = Array.isArray(p.recent) ? (p.recent as Loose[]) : [];
  return {
    ...p,
    ...up(p),
    recent: recent.map((r) => ({ ...r, sections: up(r.sections) })),
  };
}

function migrateToV5(persisted: unknown, version: number, educationIds: readonly string[]): Loose {
  if (version < 2 || !persisted || typeof persisted !== 'object')
    return {
      ...emptySections(),
      analysisId: newAnalysisId(),
      updatedAt: null,
      recent: [],
      nav: {},
      favorites: [],
    };
  if (version >= 7) return persisted as Loose;
  const p = persisted as Loose;
  // v4 → v5: 섹션은 그대로, 없던 favorites는 빈 배열
  if (version === 4) return { ...p, favorites: sanitizeFavorites(p.favorites) };
  const recent = Array.isArray(p.recent) ? (p.recent as Loose[]) : [];
  const up = (s: unknown) =>
    migrateSectionsV3(version < 3 ? migrateSectionsV2(s, educationIds) : s);
  return {
    ...up(p),
    analysisId: typeof p.analysisId === 'string' ? p.analysisId : newAnalysisId(),
    updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : null,
    recent: recent.map((r) => ({ ...r, sections: up(r.sections) })),
    nav: version < 3 ? {} : obj(p.nav),
    favorites: [],
  };
}

/** 최근 분석 라벨: "강남구 · 30평대 매매" */
export function recentLabel(s: AnalysisSections): string {
  const c = s.conditions;
  const region = (c.regions ?? []).map((code) => labelOf(REGIONS, code) ?? code).join('·');
  const size = c.sizeMode === 'rooms' ? labelOf(ROOMS, c.rooms) : labelOf(SIZE_BANDS, c.sizeBand);
  const tail = [size, '매매'].filter(Boolean).join(' ');
  const parts = [region, tail].filter((x) => x && x.length > 0);
  return parts.length ? parts.join(' · ') : '조건 입력 전 분석';
}

const RECOVERING_STORAGE = createRecoveringStorage<Partial<AnalysisState>>(ANALYSIS_STORE_VERSION);

export const useAnalysisStore = create<AnalysisState>()(
  persist(
    (set, get) => ({
      ...emptySections(),
      analysisId: newAnalysisId(),
      updatedAt: null,
      recent: [],
      nav: {},
      favorites: [],
      contactPlan: [],
      callPrep: {},
      callLogs: [],
      interestAsked: {},
      toggleInterestAsked: (complexKey, questionId) => set((s) => ({ interestAsked: toggleAskedIn(s.interestAsked, complexKey, questionId) })),
      conditionProfile: freshConditionProfile(),
      purpose: DEFAULT_PURPOSE,
      pathTouchedByUser: false,
      setPurpose: (p) => set({ purpose: normalizePurpose(p), updatedAt: Date.now() }),
      markPathTouched: () => {
        if (!get().pathTouchedByUser) set({ pathTouchedByUser: true });
      },
      purposeAnswers: emptyPurposeAnswers(),
      profile: null,
      profileHistory: [],
      setIntakeProfile: (next) =>
        set((s) => (next === s.profile ? {} : { profile: next, profileHistory: pushProfileHistory(s.profileHistory, s.profile), updatedAt: Date.now() })),
      checkCart: [],
      setCheckCart: (next) => set({ checkCart: sanitizeCheckCart(next) }),
      checkDraft: null,
      setCheckDraft: (next) => set({ checkDraft: next === null ? null : sanitizeCheckDraft(next) }),
      setPurposeAnswer: (p, key, value) => {
        const q = questionOf(key);
        if (!q || q.purpose !== p) return false;
        if (value !== null && !answerOk(key, value, thisYearMonth())) return false;
        set((s) => {
          const row = { ...s.purposeAnswers[p] };
          if (value === null) delete row[key];
          else row[key] = typeof value === 'string' ? value : { year: value.year, month: value.month };
          return { purposeAnswers: { ...s.purposeAnswers, [p]: row } };
        });
        return true;
      },
      toggleContact: (complexKey, brokerId) =>
        set((s) => ({
          contactPlan: toggleContactIn(s.contactPlan, complexKey, brokerId, new Date().toISOString()),
        })),
      saveCallPrep: (brokerId, complexKey, entry) =>
        set((s) => ({
          callPrep: {
            ...s.callPrep,
            [callPrepKey(brokerId, complexKey)]: { ...entry, updatedAt: new Date().toISOString() },
          },
        })),
      addCallLog: (log, dropOldest = false) => {
        const r = addCallLogTo(get().callLogs, log, dropOldest);
        if (r.result === 'added') set({ callLogs: r.list });
        return r.result;
      },
      updateCallLog: (log) =>
        set((s) => ({ callLogs: s.callLogs.map((l) => (l.id === log.id ? log : l)) })),
      removeCallLog: (id) => set((s) => ({ callLogs: s.callLogs.filter((l) => l.id !== id) })),
      clearContacts: () => set({ callLogs: [], callPrep: {}, contactPlan: [], interestAsked: {} }),
      addFavorite: (input) => {
        const r = addFavoriteTo(get().favorites, input, new Date().toISOString());
        if (r.result !== 'full') set({ favorites: r.list });
        return r.result;
      },
      removeFavorite: (key) => set((s) => ({ favorites: removeFavoriteFrom(s.favorites, key) })),
      toggleFavorite: (input) => {
        const r = toggleFavoriteIn(get().favorites, input, new Date().toISOString());
        if (r.result !== 'full') set({ favorites: r.list });
        return r.result;
      },
      setMemo: (key, memo) => set((s) => ({ favorites: setMemoIn(s.favorites, key, memo) })),
      reorder: (key, delta) => set((s) => ({ favorites: reorderIn(s.favorites, key, delta) })),
      setReturnTo: (id) => set({ nav: id ? { returnTo: id } : {} }),
      setSection: (section, patch) =>
        set((s) => ({
          [section]: { ...s[section], ...patch },
          updatedAt: Date.now(),
          // P53 D176 활용 방식을 직접 바꾸면(설정 화면·질문 3개 등 자세히 입력) 그 뒤로 목적이 활용 방식을 미리 고르지 않는다
          ...(section === 'listing' && 'use' in (patch as object) && (patch as Partial<ListingInput>).use !== s.listing.use ? { pathTouchedByUser: true } : {}),
        })),
      reset: () =>
        set({
          ...emptySections(),
          analysisId: newAnalysisId(),
          updatedAt: Date.now(),
          nav: {},
          conditionProfile: freshConditionProfile(),
          purpose: DEFAULT_PURPOSE,
          pathTouchedByUser: false,
          purposeAnswers: emptyPurposeAnswers(),
        }),
      saveRecent: (now = Date.now()) => {
        const s = get();
        const entry: RecentAnalysis = {
          id: s.analysisId,
          label: recentLabel(s),
          savedAt: now,
          sections: pickSections(s),
        };
        const rest = s.recent.filter((r) => r.id !== s.analysisId);
        set({ recent: [entry, ...rest].slice(0, RECENT_MAX) });
      },
      restoreRecent: (id) => {
        const r = get().recent.find((x) => x.id === id);
        if (!r) return false;
        // P31 복원한 분석의 조건 출처는 섹션 값으로 다시 정한다(넣은 값 = 내가 입력)
        set({
          ...pickSections(r.sections),
          analysisId: r.id,
          updatedAt: Date.now(),
          nav: {},
          conditionProfile: freshConditionProfile(),
        });
        return true;
      },
    }),
    {
      name: ANALYSIS_STORAGE_KEY,
      version: ANALYSIS_STORE_VERSION,
      // P20 C-6 깨진 저장값·미래 버전은 백업하고 읽을 수 있는 부분만 살린다(src/store/recovery.ts)
      storage: RECOVERING_STORAGE,
      merge: recoveringMerge<AnalysisState>(RECOVERING_STORAGE, {
        currentVersion: ANALYSIS_STORE_VERSION,
        sectionKeys: SECTION_KEYS,
        defaults: emptySections() as unknown as Record<string, unknown>,
      }),
      partialize: (s) => ({
        ...pickSections(s),
        analysisId: s.analysisId,
        updatedAt: s.updatedAt,
        recent: s.recent,
        nav: s.nav,
        favorites: s.favorites,
        contactPlan: s.contactPlan,
        callPrep: s.callPrep,
        callLogs: s.callLogs,
        interestAsked: s.interestAsked,
        conditionProfile: s.conditionProfile,
        purpose: s.purpose,
        pathTouchedByUser: s.pathTouchedByUser,
        purposeAnswers: s.purposeAnswers,
        profile: s.profile,
        profileHistory: s.profileHistory,
        checkCart: s.checkCart,
        checkDraft: s.checkDraft,
      }),
      // v1(P0 뼈대)은 필드가 달라 버린다. v2 → v3(P12)은 migrateAnalysisState
      migrate: (persisted, version) =>
        migrateAnalysisState(persisted, version) as unknown as AnalysisState,
    },
  ),
);

/** 화면 흐름(engine/flow.ts)에 넘길 상태. funding 객체 참조가 같으면 다시 그리지 않는다. */
export function useFlowState(): FlowState {
  const funding = useAnalysisStore((st) => st.funding);
  const favorites = useAnalysisStore((st) => st.favorites.length);
  const contacts = useAnalysisStore((st) => st.contactPlan.length);
  const callPrepOpened = useAnalysisStore((st) => Object.keys(st.callPrep).length > 0);
  const callLogs = useAnalysisStore((st) => st.callLogs.length);
  const quickStart = useAnalysisStore((st) => !!st.conditionProfile?.quickStart);
  return {
    loanChoice: funding.loanChoice,
    loanTypes: funding.loanTypes,
    favorites,
    contacts,
    callPrepOpened,
    callLogs,
    quickStart,
  };
}

/** 지금 입력 섹션 묶음(계산·요약용). 섹션 객체 참조가 바뀔 때만 새 객체. */
export function useSections(): AnalysisSections {
  const conditions = useAnalysisStore((s) => s.conditions);
  const listing = useAnalysisStore((s) => s.listing);
  const preferences = useAnalysisStore((s) => s.preferences);
  const funding = useAnalysisStore((s) => s.funding);
  const loanCommon = useAnalysisStore((s) => s.loanCommon);
  const credit = useAnalysisStore((s) => s.credit);
  const mortgage = useAnalysisStore((s) => s.mortgage);
  const selectedProducts = useAnalysisStore((s) => s.selectedProducts);
  const opportunity = useAnalysisStore((s) => s.opportunity);
  const assumptions = useAnalysisStore((s) => s.assumptions);
  const regions = useAnalysisStore((s) => s.regions);
  const map = useAnalysisStore((s) => s.map);
  return useMemo(
    () => ({
      regions,
      map,
      conditions,
      listing,
      preferences,
      funding,
      loanCommon,
      credit,
      mortgage,
      selectedProducts,
      opportunity,
      assumptions,
    }),
    [
      map,
      conditions,
      listing,
      preferences,
      funding,
      loanCommon,
      credit,
      mortgage,
      selectedProducts,
      opportunity,
      assumptions,
      regions,
    ],
  );
}
