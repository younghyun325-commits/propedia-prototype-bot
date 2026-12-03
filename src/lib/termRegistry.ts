/**
 * P29 E 첫 등장 규칙: 한 화면에서 같은 용어의 <Term>이 여럿이면 문서 순서로 맨 앞 하나만 쉬운 설명(점선 밑줄 + ?)을 단다.
 * <Term>은 보이지 않는 표식(span hidden)을 두고 여기에 등록한다. 등록·해제 때 같은 용어의 <Term>만 다시 판정한다(동기, 레이아웃 효과 안).
 * 화면은 한 번에 하나라 화면별 범위를 따로 두지 않는다(사이드바·상단 바·Ctrl K에는 <Term>을 두지 않는다).
 */
type Listener = () => void;

const marks = new Map<string, Set<Element>>();
const listeners = new Map<string, Set<Listener>>();

function notify(id: string): void {
  const outer = hiddenCache;
  hiddenCache = outer ?? new WeakMap();
  try {
    for (const l of [...(listeners.get(id) ?? [])]) l();
  } finally {
    hiddenCache = outer;
  }
}

export function registerTerm(id: string, el: Element): () => void {
  let set = marks.get(id);
  if (!set) marks.set(id, (set = new Set()));
  set.add(el);
  notify(id);
  return () => {
    set.delete(el);
    notify(id);
  };
}

export function subscribeTerm(id: string, l: Listener): () => void {
  let set = listeners.get(id);
  if (!set) listeners.set(id, (set = new Set()));
  set.add(l);
  return () => {
    set.delete(l);
  };
}

/**
 * P39 A-5 접혀 있어 보이지 않는 자리(hidden 조상 — 표식 자신의 hidden span은 빼고).
 * 알림 한 번(notify — 같은 용어 표식들이 한꺼번에 다시 판정) 동안만 표식마다 한 번 계산한다. 큰 화면을 정리할 때 표식 수백 개가
 * 서로를 다시 판정하며 비교마다 DOM을 거슬러 올라가면 느려졌다(p31-chipbar 정리 훅 10초 초과). 알림 밖(등록 때 자기 판정)은 바로 계산.
 */
let hiddenCache: WeakMap<Element, boolean> | null = null;
function inHidden(el: Element): boolean {
  if (!hiddenCache) return !!el.parentElement?.closest('[hidden]');
  let v = hiddenCache.get(el);
  if (v === undefined) {
    v = !!el.parentElement?.closest('[hidden]');
    hiddenCache.set(el, v);
  }
  return v;
}

/**
 * 이 표식이 같은 용어 중 첫 등장인가(문서에 붙어 있는 것만 비교).
 * P39 A-5: 접힌 곳(hidden)과 보이는 곳 양쪽에 있으면 보이는 쪽이 첫 등장. 같은 쪽끼리는 문서 순서로 맨 앞.
 */
export function isFirstTerm(id: string, el: Element): boolean {
  if (!el.isConnected) return false;
  const hidden = inHidden(el);
  for (const other of marks.get(id) ?? []) {
    if (other === el || !other.isConnected) continue;
    const oh = inHidden(other);
    if (oh !== hidden) {
      if (hidden) return false; // 나는 접혔고 다른 것이 보임
      continue; // 나는 보이고 다른 것이 접힘
    }
    if (other.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) return false;
  }
  return true;
}

/** P39 A-5 접힌 섹션을 펴거나 접으면(본문을 DOM에 둔 채 hidden만 바뀜) 모든 용어를 다시 판정한다 */
export function recheckAllTerms(): void {
  for (const id of [...listeners.keys()]) notify(id);
}
