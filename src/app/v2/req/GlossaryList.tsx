/**
 * DS10 S12-4(D568) 어려운 말 풀이(옛 /glossary) — 사전 목록 config/glossaryTerms.ts(검토 끝난 한 줄 설명)를 그대로 보여 준다.
 * 열린 접힌 곳(`data-more="body"`) 안이라 전문 용어 이름을 써도 된다. 금지어가 든 줄은 보이지 않는다(원칙 4·직선거리).
 * 이 파일은 `/me`에서 "어려운 말 풀이"를 열 때만 받는다.
 */
import { useMemo, useState } from 'react';
import { BANNED_WORDS } from '../../../copy/glossary';
import { plainTools as T } from '../../../copy/plainTools';
import { GLOSSARY_INDEX } from '../../../config/glossaryTerms';
import { forbiddenIn } from '../../../lib/wording';

// 새 디자인 금지어(copy/glossary) + 화면 금지어 목록(lib/wording) 어느 쪽에 걸려도 뺀다
const safe = GLOSSARY_INDEX.filter((e) => {
  const t = `${e.term} ${e.short}`;
  return !BANNED_WORDS.some((w) => t.includes(w)) && forbiddenIn(t).length === 0;
});

/** 이름·다른 이름·설명에 찾는 글이 있는 항목(가나다순) */
export function glossaryMatches(q: string): typeof safe {
  const s = q.trim();
  const list = s ? safe.filter((e) => [e.term, ...(e.aka ?? []), e.short].some((x) => x.includes(s))) : safe;
  return [...list].sort((a, b) => a.term.localeCompare(b.term, 'ko'));
}

export default function GlossaryList() {
  const [q, setQ] = useState('');
  const list = useMemo(() => glossaryMatches(q), [q]);
  return (
    <div className="v2m-gloss" data-more="body" data-testid="v2m-glossary-body">
      <input className="v2m-gloss__q" type="search" aria-label={T.glossary.search} placeholder={T.glossary.search} value={q} onChange={(e) => setQ(e.target.value)} data-testid="v2m-glossary-q" />
      {list.length === 0 ? (
        <p>{T.glossary.none}</p>
      ) : (
        <dl className="v2m-gloss__list">
          {list.map((e) => (
            <div key={e.id} className="v2m-gloss__row" data-testid="v2m-glossary-row">
              <dt>{e.term}</dt>
              <dd>{e.short}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
