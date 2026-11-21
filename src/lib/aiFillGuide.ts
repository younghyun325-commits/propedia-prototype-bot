/**
 * P41 E-2 '내 AI로 채우기' 안내문(AI에게 복사해 줄 글). 항목·선택지는 domain/conditionForm toFormSchema 하나에서 만든다.
 * **사용자의 지금 조건 값을 넣지 않는다**(형식만 — tests/p41-ai-fill-sheet). 돈·대출 항목은 양식에 없다(toFormSchema가 뺌).
 */
import { toFormSchema } from '../domain/conditionForm';
import { AI_FENCE } from '../domain/aiAnswer';

/** 답 형식 예(코드 묶음 하나) */
export const AI_ANSWER_FORMAT = '{"v":1,"fields":{"<key>":{"value":...,"said":true}}}';

const KIND_TEXT: Record<string, string> = {
  choice: '하나',
  multi: '여러 개면 목록 ["…","…"]',
  number: '숫자',
  range: '범위',
};

/** 안내문 전문 */
export function buildAiGuide(): string {
  const f = toFormSchema();
  const lines: string[] = [
    '아래는 프로피디아(강남구 아파트·오피스텔 조건 비교)에 넣을 조건 양식이에요.',
    '지금까지 나눈 대화에서 내 조건을 찾아 이 양식으로 채워 주세요.',
    '',
    '지켜 주세요',
    '- 모르는 항목은 비워 두세요. 짐작해서 채우지 마세요.',
    '- 내가 대화에서 직접 말한 값만 "said": true로 표시해 주세요. 그 밖은 "said": false예요.',
    '- 값은 아래 선택지의 value만 써 주세요. 관심 동은 동 이름(예: 역삼동)으로 써도 돼요.',
    '- 보유 자산·소득·대출 같은 돈 정보는 넣지 마세요. 앱에서 직접 넣어요.',
    '',
    '항목(key · 이름 · 고르는 수 · 선택지)',
  ];
  for (const x of f.fields) {
    const opts = x.options?.length ? ` · ${x.options.map((o) => `${o.value}=${o.label}`).join(', ')}` : '';
    lines.push(`- ${x.key} · ${x.label} · ${KIND_TEXT[x.kind] ?? x.kind}${opts} — ${x.hint}`);
  }
  lines.push('', '답은 아래 형식의 코드 묶음 하나로만 주세요.', '```' + AI_FENCE, AI_ANSWER_FORMAT, '```');
  return lines.join('\n');
}
