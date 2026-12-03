/**
 * DS5-1 G(D462) `npm run copy:sentence` — 새 디자인 화면 글이 **해요체 완결 문장**인지 본다(순수 DOM 함수 — copy:plain·copy:budget과 같은 화면 목록).
 * 문장 자리 = p·li·설명·카드 줄·보조 줄·정보 줄. 제목(h1~h3·박스 제목)·버튼·배지·칩·메뉴·데이터 이름은 짧은 이름꼴을 허용해서 보지 않는다.
 * 끝이 `필요`·`가능`·`예정`·`에서`·`하면`·`중`이면 실패(예: "살 때 구청 허가 필요" → "살 때 구청 허가를 받아야 해요").
 * 예외는 SENTENCE_EXCEPTIONS 한 곳(글 + 까닭).
 */
import type { CopyProblem } from './check';

export const SENTENCE_BAD_END = /(필요|가능|예정|에서|하면|중)$/;

/** 예외 목록 한 곳 — 문장 자리에 있지만 이름꼴이 맞는 글 */
export const SENTENCE_EXCEPTIONS: readonly { text: string; reason: string }[] = [];

const SKIP = '[data-copy-ignore], [data-copy-hidden], [hidden]';
const NOT_SENTENCE = 'button, nav, h1, h2, h3, [data-badge], [data-chip], [data-copy="box-title"], [data-role="name"], [data-proper-noun]';
const SENTENCE_SPOTS = 'p, li, [data-copy="desc"], [data-copy="card-line"], [data-copy="meta"], [data-copy="fact-line"]';

function ownText(el: Element): string {
  const parts: string[] = [];
  const walk = (n: Node) => {
    if (n.nodeType === 3) parts.push(n.nodeValue ?? '');
    else if (n.nodeType === 1) {
      const e = n as Element;
      if (e !== el && (e.matches(SKIP) || e.matches(NOT_SENTENCE))) return;
      for (const c of e.childNodes) walk(c);
    }
  };
  walk(el);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/** 끝 문장 하나만 본다(" · "로 이은 줄은 마지막 조각) — 물음표·느낌표·마침표는 떼고 */
export function sentenceEndProblem(text: string): boolean {
  const last = (text.split(' · ').pop() ?? '').replace(/[.!?…\s]+$/u, '').trim();
  if (!last || !/[가-힣]$/.test(last)) return false;
  if (SENTENCE_EXCEPTIONS.some((x) => x.text === text)) return false;
  return SENTENCE_BAD_END.test(last);
}

export function checkSentences(screen: Element): CopyProblem[] {
  const out: CopyProblem[] = [];
  const spots = [...screen.querySelectorAll(SENTENCE_SPOTS)].filter((e) => !e.closest(SKIP) && !e.closest(NOT_SENTENCE));
  // 안쪽에 다른 문장 자리가 있는 바깥 자리는 안쪽이 대신 본다
  for (const e of spots) {
    if (spots.some((o) => o !== e && e.contains(o))) continue;
    const t = ownText(e);
    if (sentenceEndProblem(t)) out.push({ rule: 'sentence', text: t, detail: '문장이 이름꼴로 끝나요 — 해요체 완결 문장으로(예: 필요 → 받아야 해요)' });
  }
  return out;
}
