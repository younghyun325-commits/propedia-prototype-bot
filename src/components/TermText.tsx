/**
 * P29 E 글 한 줄에서 사전 용어를 찾아 <Term>으로 감싼다(lib/termMatch.ts findTerms, 긴 이름 먼저).
 * 같은 화면의 두 번째부터는 <Term>이 글자만 보여 준다(첫 등장 규칙, lib/termRegistry.ts) — 그래서 글마다 마음 놓고 감싸도 된다.
 * 누르는 요소(버튼·링크·탭·선택지) 안에는 쓰지 않는다(버튼 안 버튼). 예외 목록은 src/config/termExceptions.ts.
 */
import { Fragment, type ReactNode } from 'react';
import Term from './Term';
import { useGlossaryIndex } from './useGlossaryIndex';

export default function TermText({ text, inline }: { text: string; inline?: boolean }) {
  const g = useGlossaryIndex();
  const hits = g ? g.findTerms(text) : [];
  if (!hits.length) return <>{text}</>;
  const out: ReactNode[] = [];
  let at = 0;
  hits.forEach((h, i) => {
    if (h.start > at) out.push(<Fragment key={`t${i}`}>{text.slice(at, h.start)}</Fragment>);
    out.push(
      <Term key={`k${i}`} id={h.id} inline={inline}>
        {h.text}
      </Term>,
    );
    at = h.end;
  });
  if (at < text.length) out.push(<Fragment key="end">{text.slice(at)}</Fragment>);
  return <>{out}</>;
}

/**
 * 글이면 TermText로 감싸고, 이미 요소면 그대로(공용 컴포넌트의 title·subtitle·label 자리용).
 * P39 A-5 deep: 글과 요소가 섞인 배열이면 글 조각만 감싼다(ⓘ 안내 InfoNote — 누르는 요소가 아닌 문단에서만 쓴다).
 */
export function TermNode({ children, inline, deep = false }: { children: ReactNode; inline?: boolean; deep?: boolean }) {
  if (typeof children === 'string') return <TermText text={children} inline={inline} />;
  if (deep && Array.isArray(children))
    return (
      <>
        {children.map((c, i) =>
          typeof c === 'string' ? <TermText key={`s${i}`} text={c} inline={inline} /> : <Fragment key={`n${i}`}>{c as ReactNode}</Fragment>,
        )}
      </>
    );
  return <>{children}</>;
}
