/**
 * P1-1(A13, D368) 단지 대본 해시 입력 — 화면(`/check/new`)과 서버(`POST /api/check/create`)가 같은 함수로 만든다.
 * 서버에는 단지 이름이 없어서 대본 전문(이름 포함)으로는 다시 계산할 수 없다. 그래서 해시 입력은
 * "보낼 값(payload)만으로 다시 만든 대본 줄(단지·평형 줄 제외)" + 단지 id + 평형대 + 대본 버전이다.
 * 대본의 말할 문장(첫 문장·스위치 문장·질문·마무리)이 하나라도 달라지면 해시가 달라지고, 사용자가 보낸 해시를 서버가 그대로 믿지 않는다.
 * 브라우저·Node 모두 Web Crypto. 이 파일은 build:server 묶음에 들어간다(src/server/handlers/checkCreate).
 */
import { buildCheckScript } from '../engine/check/script';
import { canonicalJson, sha256Hex } from '../engine/check/consentHash';
import type { CheckPayload } from '../engine/check/payloadSchema';
import type { ConfirmedProfile } from '../engine/check/questions';
import type { IntakeHomes } from '../domain/intakeStored';

export type ScriptHashFields = Pick<CheckPayload, 'area_band' | 'budget_band' | 'move_in_by' | 'use' | 'homes_band' | 'toggles' | 'questions' | 'script_version'>;

/** 해시 입력 형식 버전(바꾸면 옛 요청의 확인 번호와 달라짐) */
export const SCRIPT_HASH_INPUT_VERSION = 1;

const HOMES_FROM_BAND: Record<NonNullable<CheckPayload['homes_band']>, IntakeHomes> = { '0': 'none', '1': 'one_keep', '2+': 'two_plus' };

/** 순수: payload → 대본을 만드는 데 쓰는 확인된 조건(대본 문장이 같아지는 값만) */
export function profileFromFields(f: ScriptHashFields): ConfirmedProfile {
  const p: ConfirmedProfile = {};
  if (f.use) p.use = f.use;
  if (f.move_in_by) p.move_in_by = f.move_in_by;
  if (f.homes_band) p.homes = HOMES_FROM_BAND[f.homes_band];
  return p;
}

/** 순수: 예산 구간 글자(1억 단위 내림) → 대본이 쓰는 만 원 값(같은 구간 문장이 나옴) */
export const budgetManFromBand = (band: string | null): number | null => (band === null ? null : Number(band) * 10_000);

/** 순수: 해시 입력 글(canonical JSON) */
export function scriptHashInput(f: ScriptHashFields, cxId: string): string {
  const areaBand = f.area_band[cxId] ?? null;
  const s = buildCheckScript({
    cxName: '',
    areaBand,
    profile: profileFromFields(f),
    toggles: f.toggles,
    budgetMan: budgetManFromBand(f.budget_band),
    questions: f.questions.map((id) => ({ id, auto: false })),
  });
  return canonicalJson({ v: SCRIPT_HASH_INPUT_VERSION, version: f.script_version, cx_id: cxId, area_band: areaBand, lines: s.lines.filter((l) => l.part !== 'place').map((l) => l.text) });
}

/** 단지 대본 해시(SHA-256 hex) — payload.script_hash[cxId]에 들어가는 값 */
export const cxScriptHash = (f: ScriptHashFields, cxId: string): Promise<string> => sha256Hex(scriptHashInput(f, cxId));
