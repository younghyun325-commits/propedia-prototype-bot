/**
 * DS5-4 B 상세 "개발 계획" 박스 — 이 단지의 사업(맨 위·강조: 종류 → 지금 단계·날짜 → 8칸 막대 → `자세히`에 단계 설명 2문장 → 공식 자료 링크) →
 * 1km 안 근처 사업 줄(이름 · 종류 · 단계 · 직선거리). 사업이 없으면 한 줄, 박스는 유지. 출처·기준 달은 ⓘ(데스크톱)·맨 아래 작은 줄(모바일).
 * 사업 영향·끝나는 때·평가 말은 쓰지 않는다(금지 목록 tests/ds5-4/redev-ui). 조감도 이미지는 가져오지 않고 공식 기관 페이지 링크만(새 창).
 */
import { useId, useState } from 'react';
import { plainZoning as Z } from '../../../copy/plainZoning';
import { BoxFrame } from './InfoBoxView';
import type { RedevView } from './redevView';

export default function RedevBox({ view, desktop }: { view: RedevView; desktop: boolean }) {
  const [explain, setExplain] = useState(false);
  const [more, setMore] = useState(false);
  const exId = useId();
  const nearId = useId();
  const s = view.self;
  // 이 단지 사업이 있으면 근처는 2줄까지 먼저(박스 4줄), 나머지는 `자세히`
  const firstNear = s ? 2 : 3;
  const shown = more ? view.near : view.near.slice(0, firstNear);
  return (
    <BoxFrame title={Z.box.redev} source={view.source} desktop={desktop} straight={view.near.length > 0} testId="v2d-box-redev">
      {s && (
        <div className="v2d-redev__self" data-testid="v2d-redev-self" data-stage={s.stageCode ?? undefined}>
          <ul className="v2d-facts">
            <li className="v2d-fact v2d-fact--mine" data-copy="fact-line" data-key="redev-self">
              <strong className="v2d-fact__value">{s.headline}</strong>
            </li>
            <li className="v2d-fact" data-copy="fact-line" data-key="redev-stage" data-none={s.stage ? undefined : '1'}>
              <span className="v2d-fact__label">{Z.redev.stage}</span>
              <strong className="v2d-fact__value" data-testid="v2d-redev-stage">
                {s.stageLine}
              </strong>
            </li>
          </ul>
          {s.bar !== null && s.stage && (
            <div className="v2d-redev__bar" role="img" aria-label={Z.redev.barLabel(s.bar, view.barSteps, s.stage)} data-testid="v2d-redev-bar" data-bar={s.bar}>
              {Array.from({ length: view.barSteps }, (_, i) => (
                <i key={i} data-on={i < s.bar! ? '1' : undefined} data-now={i === s.bar! - 1 ? '1' : undefined} />
              ))}
            </div>
          )}
          {s.bar !== null && s.stage && (
            <p className="v2d-box__foot v2d-redev__cap" data-copy="meta">
              {s.stage}
            </p>
          )}
          <div className="v2d-redev__acts">
            {s.explain && (
              <button type="button" className="v2d-linkbtn" aria-expanded={explain} aria-controls={exId} data-copy-role="disclosure" onClick={() => setExplain((v) => !v)} data-testid="v2d-redev-explain">
                {explain ? Z.close : Z.more}
                <span aria-hidden="true">{explain ? ' ⌃' : ' ⌄'}</span>
              </button>
            )}
            {s.url && (
              <a className="v2d-redev__link" href={s.url} target="_blank" rel="noopener noreferrer" data-testid="v2d-redev-official">
                {Z.redev.official} <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
          {s.explain && (
            <div id={exId} data-more="body" hidden={!explain}>
              {explain && (
                <ul className="v2d-redev__explain">
                  {s.explain.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
      {view.near.length > 0 ? (
        <>
          <ul className="v2d-facts" id={nearId} data-testid="v2d-redev-near">
            {shown.map((l) => (
              <li key={l.key} className="v2d-fact" data-copy="fact-line" data-key={l.key}>
                <span className="v2d-fact__label" data-role="name">
                  {l.name}
                </span>
                <strong className="v2d-fact__value">{l.value}</strong>
              </li>
            ))}
          </ul>
          {view.near.length > firstNear && (
            <button type="button" className="v2d-linkbtn" aria-expanded={more} aria-controls={nearId} data-copy-role="disclosure" onClick={() => setMore((v) => !v)}>
              {more ? Z.close : Z.more}
              <span aria-hidden="true">{more ? ' ⌃' : ' ⌄'}</span>
            </button>
          )}
        </>
      ) : (
        view.empty && (
          <ul className="v2d-facts">
            <li className="v2d-fact" data-copy="fact-line" data-key="redev-empty" data-none={view.empty === Z.redev.noPoint ? '1' : undefined} data-testid="v2d-redev-empty">
              <strong className="v2d-fact__value">{view.empty}</strong>
            </li>
          </ul>
        )
      )}
    </BoxFrame>
  );
}
