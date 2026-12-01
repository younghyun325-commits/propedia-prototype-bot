/**
 * A09a-1 확인 요청(서버 없이, 기기 안에서 끝나는 부분) — 공용 타입. 문구 묶음은 src/data/check/checkTexts.json(`npm run build:check-texts`, yaml 3개에서).
 * 서버(A08 뒤)가 같은 함수·같은 스키마로 다시 계산하려고 순수 함수만 둔다(React·fetch·Date 없음).
 */
export const QUESTION_IDS = ['listing_exists', 'asking_price', 'floor', 'move_in_date', 'tenant', 'move_in_ready'] as const;
export type QuestionId = (typeof QUESTION_IDS)[number];

/** A11 결과 입력 폼 칸 이름(미리 정함) */
export const RESULT_FIELDS = ['listing_count_band', 'asking_min', 'asking_max', 'floor_band', 'move_in_from', 'tenant_status'] as const;
export type ResultField = (typeof RESULT_FIELDS)[number];

export interface CheckQuestionDef {
  id: QuestionId;
  label: string;
  script: string;
  result_fields: ResultField[];
  default: boolean;
  locked: boolean;
  locked_note?: string;
}

export interface CheckScriptDef {
  version: string;
  opening: { human: string; ai: string | null };
  place: string;
  place_no_band: string;
  lead_questions: string;
  closing: string;
}

export interface ConsentItem {
  id: 'server_store' | 'call_proxy' | 'contact_share' | 'overseas_transfer';
  title: string;
  required: boolean;
  /** P0 = 지금 단계 화면, P1 = 다음 단계(지금 화면에 숨김) */
  phase: 'P0' | 'P1';
  /** false = 아직 고를 수 없음(연락처는 로그인 방식 결정 뒤) */
  enabled: boolean;
  body: string[];
  withdraw: string;
}

export interface ConsentTexts {
  text_version: string;
  status: 'draft' | 'approved';
  items: ConsentItem[];
}

export interface CheckTexts {
  questions: CheckQuestionDef[];
  script: CheckScriptDef;
  consent: ConsentTexts;
}
