/**
 * P18 E S16 통화 준비: 내 조건 항목·물어볼 것 기본 목록·통화 대본(정해진 틀, AI 호출 없음). 순수 함수.
 *
 * - 대본 = 인사 → 켠 조건 → 물어볼 것(체크한 순서) → 마무리. 꺼진 항목(특히 소득·자산·대출 상품)은 넣지 않는다.
 * - 존댓말, 짧은 문장. 금액은 "n억 n천만 원 안팎"(speakMan).
 * - 협상 요령·가격을 깎는 방법·상대를 떠보는 문장은 넣지 않는다. 질문 문구에 숫자 기준(중개보수율 등)을 넣지 않는다.
 * - 대본은 저장하지 않고 매번 만든다(store callPrep에는 입력만).
 */
import type { CallQuestion, SpeakKey } from '../store/contacts';
import type { UseKind } from '../store/analysis';
import { withJosa } from './josa';

/** 말하기 쉬운 금액: 천만 원 단위로 반올림해 "2억 4천만 원 안팎". 1천만 원 미만은 백만 원 단위 */
export function speakMan(man: number): string {
  if (!Number.isFinite(man) || man <= 0) return '';
  if (man < 1000) return `${Math.max(100, Math.round(man / 100) * 100).toLocaleString('ko-KR')}만 원 안팎`;
  const v = Math.round(man / 1000) * 1000;
  const eok = Math.floor(v / 10000);
  const chun = (v % 10000) / 1000;
  const parts: string[] = [];
  if (eok > 0) parts.push(`${eok}억`);
  if (chun > 0) parts.push(`${chun}천만`);
  return `${parts.join(' ')} 원 안팎`;
}

/** 마지막 글자에 받침이 있는지(한글이 아니면 숫자·영문 읽기를 따지지 않고 받침 없음으로 본다) */
export function hasBatchim(word: string): boolean {
  const c = word.trim().slice(-1).charCodeAt(0);
  if (c < 0xac00 || c > 0xd7a3) return false;
  return (c - 0xac00) % 28 !== 0;
}
/** 받침에 따라 '이죠'/'죠', '으로'/'로'(ㄹ 받침은 '로') */
export const withJyo = (w: string) => `${w}${hasBatchim(w) ? '이죠' : '죠'}`;
export function withRo(w: string): string {
  const c = w.trim().slice(-1).charCodeAt(0);
  const jong = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : 0;
  return `${w}${jong === 0 || jong === 8 ? '로' : '으로'}`;
}


// ── P19 A-1 말하기 정리 ─────────────────────────────────────

/** 인사에서 뗄 법인 형태(앞에서부터 차례로 지운다) */
export const BROKER_NAME_STRIP: readonly (string | RegExp)[] = [
  '주식회사',
  '(주)',
  '㈜',
  '유한회사',
  '중개법인',
  '공인중개사사무소',
];

/**
 * 대본 인사용 사무소 이름: 법인 형태를 떼고 앞뒤 공백을 지운다.
 * 떼고 나서 빈 문자열이거나 2글자 미만이면 원래 이름(앞뒤 공백만 지움)을 쓴다. S15·S16 목록 이름은 이 함수를 쓰지 않는다.
 */
export function shortBrokerName(name: string): string {
  const orig = (name ?? '').trim();
  let s = orig;
  for (const t of BROKER_NAME_STRIP) s = typeof t === 'string' ? s.split(t).join('') : s.replace(t, '');
  s = s.replace(/\s+/g, ' ').trim();
  return s.length < 2 ? orig : s;
}

/** 대본에 남으면 안 되는 기호(숫자 사이 하이픈 전화번호는 예외라 넣지 않는다) */
export const UNSPEAKABLE_RE = /[+~～/→㎡()（）]/;

/** 평형대·면적 구간 표기를 말하기용으로: "40평대+" → "40평대 이상", "전용 25~40㎡" → "전용 25에서 40제곱미터" */
export function speakBandLabel(label: string): string {
  return speakable(label);
}

/**
 * 이름(단지·상품)을 말하기용으로: 괄호는 풀어 쓰고(내용은 남김) 그 밖 기호를 말로 바꾼다.
 * 예: "압구정 현대(10,13,14차)" → "압구정 현대 10,13,14차"
 */
export function speakName(name: string): string {
  return speakable(name.replace(/[(（]\s*/g, ' ').replace(/\s*[)）]/g, ' ').replace(/\//g, ' '));
}

/**
 * 문장을 말하기용으로: 괄호 안 보충 설명은 뺀다("융자(근저당)가" → "융자가"),
 * "~"는 "에서", "/"는 "또는", "→"는 "그다음", "㎡"는 "제곱미터", 뒤에 붙은 "+"는 "이상".
 */
export function speakable(text: string): string {
  return text
    .replace(/\s*[(（][^()（）]*[)）]/g, '')
    .replace(/[()（）]/g, ' ')
    .replace(/\s*[~～]\s*/g, '에서 ')
    .replace(/\s*→\s*/g, ' 그다음 ')
    .replace(/\s*\/\s*/g, ' 또는 ')
    .replace(/㎡/g, '제곱미터')
    .replace(/(\S)\+(?=\s|$|[.,?!])/g, '$1 이상')
    .replace(/\+/g, ' 더하기 ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ([.,?!])/g, '$1')
    .trim();
}

/** 한 줄에 질문이 둘 이상이면 물음표 뒤에서 나눈다(물음표 없는 끝 문장은 마지막 질문에 붙인다) */
export function splitQuestions(text: string): string[] {
  const t = text.trim();
  if (!t) return [];
  const parts = t.match(/[^?？]+[?？]/g) ?? [];
  const rest = t.slice(parts.join('').length).trim();
  const out = parts.map((p) => p.trim()).filter(Boolean);
  if (rest) out.push(rest);
  return out.length ? out : [t];
}

export interface ScriptContext {
  brokerName: string;
  /** 단지(필지) 이름. 필지는 지번 */
  placeName: string;
  bandLabel: string | null;
  assetType: 'apartment' | 'officetel' | 'parcel';
  use: UseKind;
  moveInWhen: string;
  budgetText: string;
  /** S09 도우미에서 고른 대출이 있는지(대출 금액이 0보다 큼) */
  hasLoan: boolean;
  incomeMan: number | null;
  assetsMan: number | null;
  /** 고른 대출 상품 이름(S07·S08). 금리 숫자는 넣지 않는다 */
  loanProductText: string | null;
  /** 전세·월세 모드의 받을 보증금(S10) */
  depositMan: number | null;
  /** 계획·사업 고시가 연결된 단지 */
  hasProject: boolean;
}

export const USE_SPEAK: Record<UseKind, string> = {
  live: '사서 직접 들어가 살 계획이에요.',
  jeonse: '사서 전세를 놓을 계획이에요.',
  wolse: '사서 월세를 놓을 계획이에요.',
};
export const USE_LABEL: Record<UseKind, string> = {
  live: '매수 후 실거주',
  jeonse: '매수 후 전세 놓기',
  wolse: '매수 후 월세 놓기',
};

export interface ConditionItem {
  key: SpeakKey;
  label: string;
  /** 화면 표시 값(없으면 '없음') */
  value: string | null;
  /** 값이 없어 대본에 넣을 수 없음 */
  empty: boolean;
}

/** 1) 내 조건 카드 항목(표 순서) */
export function conditionItems(c: ScriptContext): ConditionItem[] {
  const it = (key: SpeakKey, label: string, value: string | null): ConditionItem => ({
    key,
    label,
    value,
    empty: !value,
  });
  return [
    it('complex', '즐겨찾기 단지·평형', [c.placeName, c.bandLabel].filter(Boolean).join(' ') || null),
    it('use', '활용 방식', USE_LABEL[c.use]),
    it('moveIn', '입주·계약 희망 시기', c.moveInWhen.trim() || null),
    it('budget', '예산 범위', c.budgetText.trim() || null),
    it('loan', '대출 이용', c.hasLoan ? '대출을 함께 쓸 계획' : null),
    it('income', '연소득', c.incomeMan ? speakMan(c.incomeMan) : null),
    it('assets', '보유 자산', c.assetsMan ? speakMan(c.assetsMan) : null),
    it('loanProducts', '대출 상품', c.loanProductText),
    it('deposit', '전세·월세 놓을 보증금', c.use !== 'live' && c.depositMan ? speakMan(c.depositMan) : null),
  ];
}

/** 기본 물어볼 것(숫자 기준 없음) */
export const BASE_QUESTIONS: readonly { id: string; text: string }[] = [
  { id: 'listing', text: '지금 이 평형대 매물이 있나요?' },
  { id: 'asking', text: '호가는 얼마인가요?' },
  { id: 'unit', text: '몇 동, 몇 층, 어느 방향인가요?' },
  { id: 'movein', text: '언제 입주할 수 있나요?' },
  { id: 'maintenance', text: '관리비는 한 달 평균 얼마 정도인가요?' },
  { id: 'repair', text: '수리 상태나 하자는 어떤가요?' },
  { id: 'lien', text: '융자나 근저당이 설정되어 있나요?' },
  { id: 'registry', text: '등기부등본을 미리 확인할 수 있을까요?' },
  { id: 'fee', text: '중개보수는 어느 범위에서 협의하시나요?' },
];

/** 조건에 따라 더하는 질문 */
export function conditionalQuestions(c: Pick<ScriptContext, 'use' | 'hasProject' | 'assetType'>): {
  id: string;
  text: string;
}[] {
  const out: { id: string; text: string }[] = [];
  if (c.use !== 'live') {
    const kind = c.use === 'jeonse' ? '전세' : '월세';
    out.push({ id: 'tenant', text: '지금 세입자가 있나요?' });
    out.push({ id: 'tenant_terms', text: '세입자가 있으면 보증금과 만기는 어떻게 되나요?' });
    out.push({ id: 'tenant_after', text: `사고 나서 바로 ${withJosa(kind, '을/를')} 놓을 수 있을까요?` });
    out.push({ id: 'rent_demand', text: `이 단지 요즘 ${kind} 수요는 어떤가요?` });
  }
  if (c.hasProject)
  {
    out.push({ id: 'project', text: '재건축 정비 사업은 어디까지 진행됐나요?' });
    out.push({ id: 'project_member', text: '조합원 지위와 관련해 확인할 사항이 있나요?' });
  }
  if (c.assetType === 'officetel')
  {
    out.push({ id: 'officetel_resident', text: '주거용으로 쓰이고 있나요?' });
    out.push({ id: 'officetel_registration', text: '전입신고가 되어 있나요?' });
  }
  return out;
}

/** 처음 여는 준비 화면의 질문 목록(모두 체크) */
export function defaultQuestions(
  c: Pick<ScriptContext, 'use' | 'hasProject' | 'assetType'>,
): CallQuestion[] {
  return [...BASE_QUESTIONS, ...conditionalQuestions(c)].map((q) => ({
    ...q,
    checked: true,
    custom: false,
  }));
}

/** 질문 목록 편집(순수 함수) */
export function moveQuestion(list: readonly CallQuestion[], id: string, delta: -1 | 1): CallQuestion[] {
  const i = list.findIndex((q) => q.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= list.length) return [...list];
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}
export function addCustomQuestion(list: readonly CallQuestion[], text: string, id: string): CallQuestion[] {
  const t = text.trim();
  if (!t) return [...list];
  return [...list, { id, text: t, checked: true, custom: true }];
}

export interface ScriptLine {
  part: 'greeting' | 'conditions' | 'questions' | 'closing';
  text: string;
}

const ask = (t: string) => (/[?？]$/.test(t.trim()) ? t.trim() : `${t.trim().replace(/[.。]$/, '')}?`);

/** 통화 대본. toggles가 꺼진 항목·값이 없는 항목은 넣지 않는다. 모든 줄은 말하기용(speakable), 한 줄 한 질문 */
export function buildCallScript(
  c: ScriptContext,
  toggles: Readonly<Record<SpeakKey, boolean>>,
  questions: readonly CallQuestion[],
): ScriptLine[] {
  const on = (k: SpeakKey) => toggles[k] === true;
  const lines: ScriptLine[] = [];
  const push = (part: ScriptLine['part'], text: string) => {
    const t = speakable(text);
    if (t) lines.push({ part, text: t });
  };
  const place =
    on('complex') && c.placeName
      ? `${speakName(c.placeName)}${c.bandLabel ? ` ${speakBandLabel(c.bandLabel)}` : ''}`
      : c.assetType === 'officetel'
        ? '이 근처 오피스텔'
        : '이 근처 아파트';
  const broker = c.brokerName ? speakName(shortBrokerName(c.brokerName)) : '';
  push('greeting', broker ? `안녕하세요, ${broker} 맞으시죠?` : '안녕하세요.');
  push('greeting', `${place} 매물을 알아보고 있어서 전화드렸어요.`);
  const cond = (text: string) => push('conditions', text);
  if (on('use')) cond(USE_SPEAK[c.use]);
  if (on('moveIn') && c.moveInWhen.trim()) cond(`입주나 계약은 ${c.moveInWhen.trim()}쯤 생각하고 있어요.`);
  if (on('budget') && c.budgetText.trim()) cond(`예산은 ${withRo(speakable(c.budgetText.trim()))} 생각하고 있어요.`);
  if (on('loan') && c.hasLoan) cond('대출을 함께 쓸 계획이에요.');
  if (on('income') && c.incomeMan) cond(`연소득은 ${speakMan(c.incomeMan)}예요.`);
  if (on('assets') && c.assetsMan) cond(`보유 자산은 ${speakMan(c.assetsMan)}예요.`);
  if (on('loanProducts') && c.loanProductText) cond(`대출은 ${speakName(c.loanProductText)}을 알아보고 있어요.`);
  if (on('deposit') && c.use !== 'live' && c.depositMan)
    cond(`${c.use === 'jeonse' ? '전세' : '월세'} 보증금은 ${withRo(speakMan(c.depositMan))} 생각하고 있어요.`);
  const asked = questions.filter((q) => q.checked && q.text.trim());
  if (asked.length) {
    push('questions', '몇 가지 여쭤볼게요.');
    for (const q of asked) for (const one of splitQuestions(speakable(q.text))) push('questions', ask(one));
  }
  push('closing', '알려 주셔서 감사합니다.');
  push('closing', '매물 정보는 문자로 보내 주실 수 있을까요?');
  push('closing', '확인하고 다시 연락드리거나 방문 약속을 잡을게요.');
  return lines;
}

export const scriptText = (lines: readonly ScriptLine[]) => lines.map((l) => l.text).join('\n');

/** S17 기록 칸과 질문의 대응(물어볼 것에서 체크한 항목이 어느 칸인지). 없는 질문은 메모 */
export const QUESTION_FIELD: Record<string, string> = {
  listing: 'listing',
  asking: 'askingMan',
  unit: 'unit',
  movein: 'moveIn',
  maintenance: 'maintenanceMan',
  lien: 'lien',
  tenant: 'tenant',
  tenant_terms: 'tenant',
};
