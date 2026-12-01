/**
 * A09a-1 F 확인 요청 대본. 기존 S16 대본(lib/callScript)을 감싼다 — 말하기용 바꾸기(speakable·speakName·speakBandLabel)와
 * 한 줄 한 질문(splitQuestions)을 그대로 쓰고, 틀(첫 문장·마무리)만 data-src/check-script.yaml 것으로 바꾼다.
 * 순서: 첫 문장(opening.human) → 단지·평형 → 켠 스위치 문장(toggleLines) → 질문(buildQuestions 순서) → 마무리.
 * 사무소 이름은 대본 글에 넣지 않는다(카드 머리에만) — 그래서 사무소가 달라도 대본 해시가 같다.
 * 대본 해시(script_hash) = 줄바꿈을 \n으로 맞춘 대본 전문의 SHA-256(hex). 브라우저·Node 모두 Web Crypto(globalThis.crypto.subtle).
 * CLAUDE.md 새 원칙 3 "사용자가 승인한 대본(해시 일치)만 발신"의 기준값이다.
 */
import { speakBandLabel, speakName, speakable, splitQuestions } from '../../lib/callScript';
import { bandName } from '../shared/bandNames';
import { CHECK_TEXTS, questionDef, type CheckQuestion, type ConfirmedProfile } from './questions';
import { toggleLines, type Toggles } from './toggles';

export interface CheckScriptInput {
  /** 단지 이름(화면 이름 그대로) */
  cxName: string;
  /** 평형대 코드(예: '30', 'O2') 또는 null */
  areaBand: string | null;
  profile: ConfirmedProfile;
  toggles: Toggles;
  /** 확인된 조건으로 만든 예산 구간 아래쪽 끝(만 원) — 대본에는 1억 단위 내림으로만 */
  budgetMan: number | null;
  questions: readonly CheckQuestion[];
}

export interface CheckScriptLine {
  part: 'opening' | 'place' | 'conditions' | 'questions' | 'closing';
  text: string;
}

export interface CheckScript {
  version: string;
  lines: CheckScriptLine[];
}

const ask = (t: string) => (/[?？]$/.test(t.trim()) ? t.trim() : `${t.trim().replace(/[.。]$/, '')}?`);

export function buildCheckScript(input: CheckScriptInput): CheckScript {
  const T = CHECK_TEXTS.script;
  const lines: CheckScriptLine[] = [];
  const push = (part: CheckScriptLine['part'], text: string) => {
    const t = part === 'opening' ? text.trim() : speakable(text);
    if (t) lines.push({ part, text: t });
  };
  push('opening', T.opening.human);
  const place = `${speakName(input.cxName)}${input.areaBand ? ` ${speakBandLabel(bandName(input.areaBand))}` : ''}`;
  push('place', (input.areaBand ? T.place : T.place_no_band).replace('{place}', place));
  for (const l of toggleLines(input.profile, input.toggles, input.budgetMan)) if (l.text) push('conditions', l.text);
  if (input.questions.length) {
    push('questions', T.lead_questions);
    for (const q of input.questions) for (const one of splitQuestions(speakable(questionDef(q.id).script))) push('questions', ask(one));
  }
  push('closing', T.closing);
  return { version: T.version, lines };
}

/** 대본 전문(해시 대상). 줄바꿈 정규화(\r\n·\r → \n), 줄 끝 공백 정리 */
export function scriptText(s: CheckScript): string {
  return s.lines
    .map((l) => l.text.replace(/\r\n?/g, '\n').trim())
    .join('\n');
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** 대본 해시(SHA-256 hex). 같은 입력이면 같은 값 */
export async function scriptHash(s: CheckScript | string): Promise<string> {
  const text = typeof s === 'string' ? s.replace(/\r\n?/g, '\n') : scriptText(s);
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('Web Crypto가 없어 대본 확인 번호를 만들 수 없어요');
  return hex(await subtle.digest('SHA-256', new TextEncoder().encode(text)));
}

/** 사무소마다 1장 — 글은 모두 같고 머리(사무소 이름·법정동·직선거리)만 다르다 */
export function scriptsForBrokers<B extends { reg_no: string }>(base: CheckScript, brokers: readonly B[]): { broker: B; script: CheckScript }[] {
  return brokers.map((broker) => ({ broker, script: base }));
}
