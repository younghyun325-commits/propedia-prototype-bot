/**
 * DS5-2 B·C 상세 "전세·월세 ⌄"·"평수별 정보 ⌄" 펼친 내용(지연 묶음 — 펼칠 때만 받음, 그래프 묶음과 같은 상한 D474).
 * 규칙은 detailMore.ts(순수). 결과만 짧게(한 줄 = 이름 + 결과), 해석 문장 없음.
 */
import { useId, useState } from 'react';
import type { ComplexFactsFile } from '../../../engine/facts/types';
import { MORE_COPY as M, areaLines, rentView } from './detailMore';
import { flowPoints } from './priceFlow';
import { plainZoning as Z } from '../../../copy/plainZoning';

type Facts = Pick<ComplexFactsFile, 'facts'>;

export function RentBody({ facts, band }: { facts: Facts; band: string | null }) {
  const { byBand, asOf } = flowPoints(facts);
  const v = rentView(facts, band, [...byBand.values()].flat(), asOf);
  const [what, setWhat] = useState(false);
  const id = useId();
  if (!v) return null;
  return (
    <div data-testid="v2d-rent-body">
      <ul className="v2d-facts">
        <li className="v2d-fact" data-copy="fact-line" data-key="jeonse">
          <span className="v2d-fact__label">{M.jeonse}</span>
          <strong className="v2d-fact__value">{v.jeonse ? M.jeonseValue(v.jeonse.man, v.jeonse.n) : Z.unknown}</strong>
        </li>
        <li className="v2d-fact" data-copy="fact-line" data-key="wolse">
          <span className="v2d-fact__label">{M.wolse}</span>
          <strong className="v2d-fact__value">{v.wolse ? M.wolseValue(v.wolse.dep, v.wolse.mon, v.wolse.d) : Z.unknown}</strong>
        </li>
      </ul>
      {v.ratio !== null && (
        <>
          <p className="v2d-price__meta" data-copy="card-line" data-testid="v2d-jeonse-ratio">
            {M.ratio(v.ratio)}
          </p>
          <button type="button" className="v2d-linkbtn" aria-expanded={what} aria-controls={id} data-copy-role="disclosure" onClick={() => setWhat((x) => !x)} data-testid="v2d-ratio-what">
            {what ? Z.close : M.ratioWhat}
            <span aria-hidden="true">{what ? ' ⌃' : ' ⌄'}</span>
          </button>
          <div id={id} data-more="body" hidden={!what}>
            {what && (
              <ul className="v2d-trades">
                {M.ratioBullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function AreaBody({ facts, type, prefer }: { facts: Facts; type: 'apt' | 'officetel'; prefer: readonly string[] }) {
  const lines = areaLines(facts, type, prefer);
  return (
    <div data-testid="v2d-area-body">
      {lines.length === 0 ? (
        <p className="v2d-fact" data-copy="fact-line" data-none="1">
          <strong className="v2d-fact__value">{M.areaNone}</strong>
        </p>
      ) : (
        <>
          <ul className="v2d-facts">
            {lines.map((l) => (
              <li key={l.m2} className={`v2d-fact${l.mine ? ' v2d-fact--mine' : ''}`} data-copy="fact-line" data-mine={l.mine ? '1' : undefined} data-testid="v2d-area-line">
                <strong className="v2d-fact__value">{l.text}</strong>
                {l.mine && <span className="v2d-fact__mine">{M.areaMine}</span>}
              </li>
            ))}
          </ul>
          <p className="v2d-box__foot" data-copy="meta">
            {M.areaNote}
          </p>
        </>
      )}
    </div>
  );
}
