/**
 * DS2-2 새 디자인 화면 글 검사(순수 DOM 함수 — jsdom·브라우저 공용). **ui.v2가 켜진 화면만** 본다.
 * - 화면 = 가장 바깥 `[data-ui="v2"]`(안쪽에 다시 v2가 있으면 바깥 하나). `[data-copy-ignore]`·`[data-copy-hidden]`·`[hidden]` 아래는 보지 않는다.
 * - checkPlain(copy:plain): 열린 더보기(`[data-more="body"]`) 밖 글에 사전의 전문 용어가 있으면 실패, 금지어는 더보기 안에서도 실패.
 *   데이터 이름(`[data-role="name"]`·`[data-proper-noun]`)은 단지 이름처럼 고칠 수 없는 글이라 뺀다.
 * - checkBudget(copy:budget): 제목·설명·카드 줄·문장 수·버튼·열린 더보기 한도. 글자 수는 공백 제외(버튼만 공백 포함).
 *   제목 줄 수는 브라우저가 잰 `data-copy-lines`가 있을 때만(jsdom은 줄을 잴 수 없음 — 화면 검사 ds1-ui 절이 붙여 넘김).
 */
import { BANNED_WORDS, GLOSSARY } from './glossary';
import { MORE_MAX_BULLETS, MORE_MAX_BULLET_CHARS, countChars } from '../ui/tokens';

export type Viewport = 'mobile' | 'desktop';
export const COPY_BUDGET = {
  h1Chars: 20,
  h1Lines: 2,
  descMax: 1,
  descChars: 35,
  cardLineChars: 22,
  cardLineNumbers: 1,
  /** DS5-1 카드 보조 줄(data-copy="meta") 글자 수 */
  metaChars: 22,
  /** DS5-1 F(D460) 정보 박스 한 줄(이름 + 결과 — 문장이 아니라 사실 한 줄) 글자 수 */
  factLineChars: 30,
  /** DS5-1 F(D460) 정보 박스 제목 글자 수 */
  boxTitleChars: 12,
  /** 보이는 문장 수(버튼·배지·칩·카드 줄·더보기 안 제외): 모바일 402px · 데스크톱 1440px */
  sentences: { mobile: 5, desktop: 8 } as Readonly<Record<Viewport, number>>,
  buttonChars: 10,
  moreBullets: MORE_MAX_BULLETS,
  moreBulletChars: MORE_MAX_BULLET_CHARS,
} as const;

export interface CopyProblem {
  rule: string;
  text: string;
  detail: string;
}

const SKIP = '[data-copy-ignore], [data-copy-hidden], [hidden]';
const NAMES = '[data-role="name"], [data-proper-noun]';
const MORE_BODY = '[data-more="body"]';

/** 검사할 화면(가장 바깥 v2, 무시 표시 없음) */
export function screenRoots(root: ParentNode): Element[] {
  return [...root.querySelectorAll('[data-ui="v2"]')].filter((e) => !e.parentElement?.closest('[data-ui="v2"]') && !e.closest(SKIP));
}

const skipped = (el: Element) => !!el.closest(SKIP);
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

/** el 아래 글(빼는 선택자 아래는 뺌) */
function textOf(el: Element, exclude: string): string {
  const parts: string[] = [];
  const walk = (n: Node) => {
    if (n.nodeType === 3) parts.push(n.nodeValue ?? '');
    else if (n.nodeType === 1) {
      const e = n as Element;
      if (e !== el && (e.matches(SKIP) || (exclude && e.matches(exclude)))) return;
      for (const c of e.childNodes) walk(c);
    }
  };
  walk(el);
  return norm(parts.join(' '));
}

/** copy:plain — 전문 용어·금지어 */
export function checkPlain(screen: Element): CopyProblem[] {
  const out: CopyProblem[] = [];
  const outside = textOf(screen, `${MORE_BODY}, ${NAMES}`);
  for (const g of GLOSSARY) {
    const hit = g.patterns.find((p) => outside.includes(p));
    if (hit) out.push({ rule: 'jargon', text: hit, detail: `닫힌 더보기 밖에 전문 용어 '${g.term}' — 화면에는 '${g.plain}'${g.allowedInMore ? '(더보기 안에서는 허용)' : ''}` });
  }
  const all = textOf(screen, NAMES);
  for (const w of BANNED_WORDS) if (all.includes(w)) out.push({ rule: 'banned', text: w, detail: `금지어 '${w}'(더보기 안에서도 안 됨)` });
  return out;
}

/**
 * 한 줄 숫자 개수 — "23억~27억" 같은 범위는 숫자 하나로 센다.
 * DS5-1(D452): 한 금액을 억·만 두 덩어리로 쓴 "12억 3,000만 원"·"11억 8천"도 금액 하나로 센다(앞 억 덩어리만 남기고 센다).
 */
export function numbersInLine(s: string): number {
  // 비율 "7개 중 4개"도 사실 하나로 센다
  const t = s.replace(/(\d[\d,.]*\s*억)\s*\d[\d,.]*\s*(?:천만|천|만)(?:\s*원)?/g, '$1').replace(/\d+\s*개\s*중\s*(\d+\s*개)/g, '$1');
  return (t.match(/\d[\d,.]*\s*[가-힣%a-zA-Z㎡]*(?:\s*[~–-]\s*\d[\d,.]*\s*[가-힣%a-zA-Z㎡]*)?/g) ?? []).length;
}

/** 문장으로 세지 않는 자리(버튼·배지·칩·메뉴·카드 줄·더보기 안) */
// DS5-1(D460): 검색 후보 줄(role="option" — 메뉴 줄과 같은 고르기 칸)도 문장으로 세지 않는다
const NOT_SENTENCE = `button, nav, [role="option"], [data-role="name"], [data-badge], [data-chip], [data-copy="card-line"], [data-copy="meta"], [data-copy="fact-line"], [data-copy="box-title"], ${MORE_BODY}`;

/** copy:budget — 글 양 */
export function checkBudget(screen: Element, vp: Viewport): CopyProblem[] {
  const out: CopyProblem[] = [];
  const B = COPY_BUDGET;
  const visible = (sel: string) => [...screen.querySelectorAll(sel)].filter((e) => !skipped(e));
  for (const h of visible('h1')) {
    const t = textOf(h, '');
    if (countChars(t) > B.h1Chars) out.push({ rule: 'h1', text: t, detail: `제목 ${countChars(t)}자 — ${B.h1Chars}자 이하` });
    const lines = Number(h.getAttribute('data-copy-lines') ?? '0');
    if (lines > B.h1Lines) out.push({ rule: 'h1-lines', text: t, detail: `제목 ${lines}줄 — ${B.h1Lines}줄 이하` });
  }
  const descs = visible('[data-copy="desc"]');
  if (descs.length > B.descMax) out.push({ rule: 'desc-count', text: '', detail: `설명 문장 ${descs.length}개 — 화면당 ${B.descMax}개` });
  for (const d of descs) {
    const t = textOf(d, '');
    if (countChars(t) > B.descChars) out.push({ rule: 'desc', text: t, detail: `설명 ${countChars(t)}자 — ${B.descChars}자 이하` });
  }
  for (const c of visible('[data-copy="card-line"]')) {
    // DS4: 줄 안쪽의 데이터 이름(단지 이름 — 숫자가 든 이름도 있음)은 빼고 센다. 줄 자체가 이름이면 그대로
    const t = textOf(c, NAMES);
    if (countChars(t) > B.cardLineChars) out.push({ rule: 'card-line', text: t, detail: `카드 줄 ${countChars(t)}자 — ${B.cardLineChars}자 이하` });
    const n = numbersInLine(t);
    if (n > B.cardLineNumbers) out.push({ rule: 'card-numbers', text: t, detail: `카드 줄 숫자 ${n}개 — 한 줄에 ${B.cardLineNumbers}개` });
  }
  // DS5-1(D452) 카드 보조 줄(작은 회색 — "84㎡ · 2026년 10월 거래"): 글자 수만(숫자 개수는 보지 않음 — 면적·날짜가 한 사실)
  for (const c of visible('[data-copy="meta"]')) {
    const t = textOf(c, NAMES);
    if (countChars(t) > B.metaChars) out.push({ rule: 'meta', text: t, detail: `보조 줄 ${countChars(t)}자 — ${B.metaChars}자 이하` });
  }
  // DS5-1 F(D460) 정보 박스 줄·제목: 글자 수만(숫자 개수는 보지 않음 — "500m 안 35곳 · 1km 안 278곳"이 한 사실)
  for (const c of visible('[data-copy="fact-line"]')) {
    // 줄 안 펼친 설명(더보기)·단추 글은 줄 길이에서 뺀다
    const t = textOf(c, `${NAMES}, ${MORE_BODY}, button`);
    if (countChars(t) > B.factLineChars) out.push({ rule: 'fact-line', text: t, detail: `정보 줄 ${countChars(t)}자 — ${B.factLineChars}자 이하` });
  }
  for (const c of visible('[data-copy="box-title"]')) {
    const t = textOf(c, '');
    if (countChars(t) > B.boxTitleChars) out.push({ rule: 'box-title', text: t, detail: `박스 제목 ${countChars(t)}자 — ${B.boxTitleChars}자 이하` });
  }
  const sentences = visible('h1, h2, h3, p, li, [data-copy="desc"]').filter((e) => !e.closest(NOT_SENTENCE) && !e.parentElement?.closest('h1, h2, h3, p, li') && textOf(e, NOT_SENTENCE) !== '');
  if (sentences.length > B.sentences[vp]) out.push({ rule: 'sentences', text: '', detail: `보이는 문장 ${sentences.length}개 — ${vp === 'mobile' ? '모바일' : '데스크톱'} ${B.sentences[vp]}개 이하` });
  for (const b of visible('button')) {
    // 펼침 줄 · DS5-5(D504) 맨 아래 작은 글씨 링크 모양 버튼(밑줄 글 한 줄 — 누름 단추 모양이 아님)은 버튼 글 한도 밖
    const role = b.getAttribute('data-copy-role');
    if (role === 'disclosure' || role === 'text-link') continue;
    const t = textOf(b, '');
    if ([...t].length > B.buttonChars) out.push({ rule: 'button', text: t, detail: `버튼 ${[...t].length}자 — ${B.buttonChars}자 이하(공백 포함)` });
  }
  // DS12-B(D591) 상세 비교 줄의 펼친 안(`data-more-kind="box"`)은 개조식 더보기가 아니라 옛 정보 박스를 담는 자리 — 줄 수·줄 길이 규칙 밖(전문 용어 규칙은 그대로 더보기 안)
  for (const body of visible(MORE_BODY).filter((b) => b.getAttribute('data-more-kind') !== 'box')) {
    const items = [...body.querySelectorAll('li')];
    if (items.length > B.moreBullets) out.push({ rule: 'more-count', text: '', detail: `열린 더보기 ${items.length}줄 — ${B.moreBullets}줄 이하` });
    for (const li of items) {
      const t = textOf(li, '');
      if (countChars(t) > B.moreBulletChars) out.push({ rule: 'more-line', text: t, detail: `더보기 줄 ${countChars(t)}자 — ${B.moreBulletChars}자 이하` });
    }
  }
  return out;
}

/** 화면마다 두 검사 */
export function checkCopy(root: ParentNode, vp: Viewport): { screen: Element; plain: CopyProblem[]; budget: CopyProblem[] }[] {
  return screenRoots(root).map((s) => ({ screen: s, plain: checkPlain(s), budget: checkBudget(s, vp) }));
}

/**
 * 브라우저에서(화면 검사): 안 보이는 요소에 data-copy-hidden, 제목 줄 수 data-copy-lines를 붙인다(그 뒤 HTML을 jsdom으로 넘겨 같은 검사).
 * 문자열로 넘겨 evalJs로 실행한다(이 파일을 페이지에 싣지 않음).
 */
export const BROWSER_ANNOTATE_JS = `(() => {
  for (const e of document.querySelectorAll('[data-ui="v2"] *')) {
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden') e.setAttribute('data-copy-hidden', '');
  }
  for (const h of document.querySelectorAll('[data-ui="v2"] h1')) {
    const lh = parseFloat(getComputedStyle(h).lineHeight) || parseFloat(getComputedStyle(h).fontSize) * 1.2;
    h.setAttribute('data-copy-lines', String(Math.max(1, Math.round(h.getBoundingClientRect().height / lh))));
  }
  return true;
})()`;
