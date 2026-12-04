/**
 * DS5-4 B 상세 "개발 계획" 박스 — 이 단지의 사업(맨 위·강조: 종류 → 지금 단계·날짜 → 8칸 막대 → `자세히`에 단계 설명 2문장 → 공식 자료 링크) →
 * 1km 안 근처 사업 줄(이름 · 종류 · 단계 · 직선거리). 사업이 없으면 한 줄, 박스는 유지. 출처·기준 달은 ⓘ(데스크톱)·맨 아래 작은 줄(모바일).
 * 사업 영향·끝나는 때·평가 말은 쓰지 않는다(금지 목록 tests/ds5-4/redev-ui). 조감도 이미지는 가져오지 않고 공식 기관 페이지 링크만(새 창).
 */
import { useId, useState } from 'react';
import { plainZoning as Z } from '../../../copy/plainZoning';
import { BoxFrame, SourceTip } from './InfoBoxView';
import OfficialLink from './OfficialLink';
import type { RedevView } from './redevView';
import { futureSourcesFor, notSeen, planNumbersFor, useFutureFiles } from './futureSources';
import { setMapPrefs } from './mapPrefs';
import { openPlan } from './planOpen';

export default function RedevBox({ view, desktop }: { view: RedevView; desktop: boolean }) {
  const [explain, setExplain] = useState(false);
  const [more, setMore] = useState(false);
  const exId = useId();
  const nearId = useId();
  const s = view.self;
  // DS10 S8(D536) 사업마다 조감도·배치도(공식 기관 페이지만) · 그릴 수 있으면 지도 "미래 모습" 열기
  const files = useFutureFiles();
  const selfSrc = s ? futureSourcesFor(s, files) : null;
  const selfPlan = s ? planNumbersFor(s, files) : null;
  const planOf = (l: { name: string; url: string | null }) => planNumbersFor(l, files);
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
            {/* DS12-C C1(D598) 사업 이름 = 개발 계획 패널 열기(목록·지도와 같은 패널) */}
            <li className="v2d-fact" data-copy="fact-line" data-key="redev-open">
              <button type="button" className="v2d-linkbtn v2d-redev__open" data-role="name" data-copy-role="text-link" onClick={() => openPlan(s.id)} data-testid="v2d-redev-open">
                {s.name} ›
              </button>
            </li>
            <li className="v2d-fact" data-copy="fact-line" data-key="redev-stage" data-none={s.stage ? undefined : '1'}>
              <span className="v2d-fact__label">{Z.redev.stage}</span>
              <strong className="v2d-fact__value" data-testid="v2d-redev-stage">
                {s.stageLine}
              </strong>
            </li>
            {/* DS10 S12(D544) 계획 숫자(고시에 적힌 것만 — 출처는 ⓘ) */}
            {selfPlan && (
              <li className="v2d-fact" data-copy="fact-line" data-key="redev-plan" data-testid="v2d-redev-plan">
                <span className="v2d-fact__label">{Z.redev.plan}</span>
                <strong className="v2d-fact__value">{selfPlan.line}</strong>
                <SourceTip text={selfPlan.source} />
              </li>
            )}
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
            <OfficialLink url={s.url} testId="v2d-redev-official" />
            <OfficialLink url={notSeen(selfSrc?.rendering, [s.url])} text={Z.redev.rendering} testId="v2d-redev-rendering" />
            <OfficialLink url={notSeen(selfSrc?.layout, [s.url, selfSrc?.rendering])} text={Z.redev.layout} testId="v2d-redev-layout" />
            {selfSrc?.futureId && (
              <button type="button" className="v2d-linkbtn" onClick={() => setMapPrefs({ future: true })} data-testid="v2d-redev-future">
                {Z.redev.openFuture}
              </button>
            )}
          </div>
          {files && !selfSrc?.rendering && !selfSrc?.layout && (
            <p className="v2d-box__foot" data-copy="meta" data-testid="v2d-redev-gathering">
              {Z.redev.gathering}
            </p>
          )}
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
            {shown.map((l) => {
              const src = futureSourcesFor(l, files);
              return (
                <li key={l.key} className="v2d-fact" data-copy="fact-line" data-key={l.key}>
                  <button type="button" className="v2d-fact__label v2d-redev__open" data-role="name" data-copy-role="text-link" onClick={() => openPlan(l.id)} data-testid="v2d-redev-near-open">
                    {l.name}
                  </button>
                  <strong className="v2d-fact__value">{l.value}</strong>
                  <OfficialLink url={l.url} testId="v2d-redev-near-official" label={l.name} />
                  <OfficialLink url={notSeen(src.rendering, [l.url])} text={Z.redev.rendering} testId="v2d-redev-near-rendering" label={l.name} />
                  <OfficialLink url={notSeen(src.layout, [l.url, src.rendering])} text={Z.redev.layout} testId="v2d-redev-near-layout" label={l.name} />
                  {/* DS10 S12(D544) 근처 사업 계획 숫자는 "자세히"를 펼쳤을 때만(처음 보이는 글 늘지 않게) */}
                  {more && planOf(l) && (
                    <span className="v2d-redev__plan" data-testid="v2d-redev-near-plan">
                      {Z.redev.plan} {planOf(l)!.line}
                      <SourceTip text={planOf(l)!.source} />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {(view.near.length > firstNear || view.near.some((l) => planOf(l))) && (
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
