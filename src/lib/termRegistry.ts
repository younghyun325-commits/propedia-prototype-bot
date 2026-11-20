/**
 * P29 E 첫 등장 규칙: 한 화면에서 같은 용어의 <Term>이 여럿이면 문서 순서로 맨 앞 하나만 쉬운 설명(점선 밑줄 + ?)을 단다.
 * <Term>은 보이지 않는 표식(span hidden)을 두고 여기에 등록한다. 등록·해제 때 같은 용어의 <Term>만 다시 판정한다(동기, 레이아웃 효과 안).
 * 화면은 한 번에 하나라 화면별 범위를 따로 두지 않는다(사이드바·상단 바·Ctrl K에는 <Term>을 두지 않는다).
 */
type Listener = () => void;

const marks = new Map<string, Set<Element>>();
const listeners = new Map<string, Set<Listener>>();

function notify(id: string): void {
  for (const l of [...(listeners.get(id) ?? [])]) l();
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

/** 이 표식이 같은 용어 중 문서 순서로 맨 앞인가(문서에 붙어 있는 것만 비교) */
export function isFirstTerm(id: string, el: Element): boolean {
  if (!el.isConnected) return false;
  for (const other of marks.get(id) ?? []) {
    if (other === el || !other.isConnected) continue;
    if (other.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) return false;
  }
  return true;
}
