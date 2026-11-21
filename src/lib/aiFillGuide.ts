/**
 * P41 E-2 '내 AI로 채우기' 안내문(AI에게 복사해 줄 글). 항목·선택지는 domain/conditionForm toFormSchema 하나에서 만든다.
 * **사용자의 지금 조건 값을 넣지 않는다**(형식만 — tests/p41-ai-fill-sheet). 돈·대출 항목은 양식에 없다(toFormSchema가 뺌).
 * P42d(D81, 2026-11-22): "짐작해서 채우지 마세요"를 없애고 직접 말한 값 → 대화·기억에서 추론한 값(basis inferred + why) → 근거 없으면 비움.
 */
import { toFormSchema } from '../domain/conditionForm';
import { AI_FENCE } from '../domain/aiAnswer';

/** 답 형식 예(코드 묶음 하나, P42d v2 — basis·why). v1({"said":true}) 묶음도 계속 읽는다(domain/aiAnswer) */
export const AI_ANSWER_FORMAT =
  '{"v":2,"fields":{"listing.use":{"value":"live","basis":"inferred","why":"아이가 곧 초등학교에 간다고 해서 실거주로 봤어요"}}}';

/** P42d(D81) "지켜 주세요" 줄 — 직접 말한 값 → 추론한 값 → 근거 없으면 비움. 돈 정보는 넣지 않는다(D67) */
export const AI_GUIDE_RULES: readonly string[] = [
  '- 내가 대화에서 직접 말한 값은 "basis": "said"로 채워 주세요.',
  '- 직접 말하지 않았어도, 지금 대화나 이전 대화, 당신이 기억하는 나에 대한 정보(가족, 직장, 생활 방식, 성향 등)로 추론할 수 있으면 최대한 채워 주세요. 이때는 "basis": "inferred"와 추론한 까닭 "why"(한 줄)를 함께 적어 주세요.',
  '- 근거가 전혀 없는 항목만 비워 두세요.',
  '- 채울 수 있는 항목이 거의 없으면(활용 방식·관심 동·집 종류를 모두 모를 때) 빈 답을 바로 주지 말고, 나에게 이 세 가지를 짧게 먼저 물어봐 주세요. 내가 답하면 그 값은 "basis": "said"예요.',
  '- 보유 자산·소득·대출 같은 돈 정보는 넣지 마세요. 앱에서 직접 넣어요.',
  '- 값은 아래 선택지의 value만 써 주세요. 관심 동은 동 이름(예: 역삼동)으로 써도 돼요.',
];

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
    '지금까지 나눈 대화와 당신이 아는 나에 대한 정보로 내 조건을 이 양식에 최대한 채워 주세요.',
    '',
    '지켜 주세요',
    ...AI_GUIDE_RULES,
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
