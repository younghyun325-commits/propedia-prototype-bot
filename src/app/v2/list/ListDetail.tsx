/**
 * DS6-1 새 단지 상세(시안 dash-D2-detail 스타일) — `/list?c=<url_id>&d=1`. 지연 묶음(`/list`를 연 뒤, 상세를 열 때만 받음 — D423).
 * 데스크톱: 왼쪽 유리 패널 내용이 목록 → 상세(위 고정 바 "← 목록" + 단지명). 모바일: 전체 높이 시트(손잡이를 내리면 닫힘 — 고른 단지 카드로).
 * 아래 고정 바: 확인 담기(담았으면 빼기) + 찜. 계산은 detailModel(엔진 결과 읽기만), 문구는 copy/plainDetail·plainZoning.
 * DS5-1(D448·D455~D459): 머리 → **가격**(최근 실거래가 크게 → 평수별 최근 거래 → 자세히에 최근 거래 3건) → 내 조건과 비교 →
 *   정보 박스(교육·교통·단지 정보 — 사실 파일을 읽기만) → 이 땅에 걸린 구역(누르면 따로 받는 묶음) → 지도에 같이 보기(지도 레이어 버튼과 같은 상태).
 * 숫자: 가격은 priceView 한 곳(공공 가격 단위값 없음 — H-67), 거리는 직선거리, 규칙 숫자 없음(허가 규칙이 확인 전이면 '확인 전' 배지).
 */
import { lazy, Suspense, useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { plainDetail as D } from '../../../copy/plainDetail';
import { plainList as L } from '../../../copy/plainList';
import { plainZoning as Z, sourceLine } from '../../../copy/plainZoning';
import { plain } from '../../../copy/plain';
import type { IntakeFields } from '../../../domain/intakeStored';
import type { ComplexFactsFile } from '../../../engine/facts/types';
import { complexFactsPath } from '../../../data/complexMaster';
import { createJsonLoader, type JsonLoader } from '../../../data/loadJson';
import type { z } from 'zod';
import Button from '../../../ui/Button';
import MoreRow from '../../../ui/MoreRow';
import StatusBadge from '../../../ui/StatusBadge';
import { SHEET_DRAG_PX } from '../../../ui/sheetRules';
import { builtYears, hasPermit, reasonText, LIST_LAYERS, type LayerId, type LayerState } from './listV2Model';
import { PRICE_COPY, priceView, recentTrades, tradeLines } from './priceView';
import { compareRows, permitRuleUnverified, summaryCounts, targetIds, type DetailTarget } from './detailModel';
import { infoBoxes } from './infoBoxes';
import { BoxFrame, FactLines } from './InfoBoxView';
import './listDetail.css';

/** D459 구역 목록·설명은 "구역 보기"를 누를 때만 받는 따로 묶음 */
const ZoningBody = lazy(() => import('./ZoningBody'));

export interface ListDetailProps {
  target: DetailTarget;
  fields: IntakeFields;
  /** 자료 기준일(YYYY-MM-DD — 단지 마스터) */
  today: string;
  desktop: boolean;
  checked: boolean;
  /** 담기가 5곳으로 찼고 이 단지는 아직 안 담음 */
  cartFull: boolean;
  onCart: () => void;
  faved: boolean;
  onFav: () => void;
  onClose: () => void;
  /** 지도 레이어(지도 위 레이어 버튼과 같은 상태) — 없으면 "지도에 같이 보기" 박스를 그리지 않음 */
  layers?: LayerState;
  onLayer?: (id: LayerId) => void;
}

const dot = (d: string) => d.replace(/-/g, '.');

/**
 * 사실 파일 받기(같은 출처 정적 파일 로더 createJsonLoader, 단지마다 한 번 — 실패하면 마스터 값만).
 * 옛 리스트의 useComplexFacts를 가져오면 공용 묶음이 하나 생겨 첫 화면 미리 받기 목록이 늘어(+20바이트) 여기 작은 로더를 둔다(모양 검사는 facts 배열만 — 같은 기준).
 */
const FactsShape = {
  safeParse: (v: unknown) => (v && typeof v === 'object' && Array.isArray((v as { facts?: unknown }).facts) ? { success: true, data: v } : { success: false }),
} as unknown as z.ZodType<ComplexFactsFile>;
const factLoaders = new Map<string, JsonLoader<ComplexFactsFile>>();
function loadFacts(urlId: string): Promise<ComplexFactsFile> {
  let l = factLoaders.get(urlId);
  if (!l) factLoaders.set(urlId, (l = createJsonLoader(complexFactsPath(urlId), FactsShape, `complex-facts/${urlId}.json`)));
  return l.load();
}

function useFacts(urlId: string): ComplexFactsFile | null {
  const [f, setF] = useState<{ id: string; file: ComplexFactsFile } | null>(null);
  useEffect(() => {
    let alive = true;
    loadFacts(urlId).then(
      (file) => alive && setF({ id: urlId, file }),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [urlId]);
  return f && f.id === urlId ? f.file : null;
}

function PriceSection({ target, facts }: { target: DetailTarget; facts: ComplexFactsFile | null }) {
  const row = target.row;
  const prefer = target.kind === 'item' ? target.item.fitAreas : [];
  const pv = priceView(row, prefer);
  const lines = tradeLines(row).slice(0, 3);
  const recent = recentTrades(facts, 3);
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <section className="v2d-sec v2d-pricebox" data-testid="v2d-price">
      <h2 className="v2d-box__title" data-copy="box-title">
        {D.priceTitle}
      </h2>
      {pv.main ? (
        <>
          <p className="v2d-price" data-copy="card-line" data-testid="v2d-price-main">
            {pv.main}
          </p>
          {pv.meta && (
            <p className="v2d-price__meta" data-copy="meta">
              {pv.meta}
            </p>
          )}
        </>
      ) : (
        <p className="v2d-price v2d-price--none" data-copy="card-line" data-testid="v2d-price-none">
          {PRICE_COPY.none} · {Z.unknown}
        </p>
      )}
      {pv.estimate && (
        <p className="v2d-price__est" data-copy="meta">
          <StatusBadge kind="unknown">{PRICE_COPY.estimateBadge}</StatusBadge> {pv.estimate}
        </p>
      )}
      {lines.length > 0 && (
        <ul className="v2d-facts" data-testid="v2d-trade-lines">
          {lines.map((l) => (
            <li key={l.band} className="v2d-fact" data-copy="fact-line">
              <span className="v2d-fact__label">{l.label}</span>
              <strong className="v2d-fact__value">{l.text}</strong>
            </li>
          ))}
        </ul>
      )}
      {recent.length > 0 && (
        <>
          <button type="button" className="v2d-linkbtn" aria-expanded={open} aria-controls={id} data-copy-role="disclosure" onClick={() => setOpen((v) => !v)} data-testid="v2d-trades-more">
            {open ? Z.close : Z.more}
            <span aria-hidden="true">{open ? ' ⌃' : ' ⌄'}</span>
          </button>
          <div id={id} data-more="body" hidden={!open}>
            {open && (
              <ul className="v2d-trades" data-testid="v2d-trades">
                {recent.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function ZoningBox({ pnu, desktop }: { pnu: string | null; desktop: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <BoxFrame title={Z.box.zoning} source={sourceLine('zoning', null)} desktop={desktop} straight={false} testId="v2d-zoning">
      <button type="button" className="v2d-linkbtn" aria-expanded={open} aria-controls={id} data-copy-role="disclosure" onClick={() => setOpen((v) => !v)} data-testid="v2d-zoning-open">
        {open ? Z.close : Z.zoning.open}
        <span aria-hidden="true">{open ? ' ⌃' : ' ⌄'}</span>
      </button>
      <div id={id} hidden={!open}>
        {open && (
          <Suspense fallback={<p className="v2d-note" data-copy="meta">{Z.zoning.loading}</p>}>
            <ZoningBody pnu={pnu} />
          </Suspense>
        )}
      </div>
    </BoxFrame>
  );
}

function LayerBox({ layers, onLayer, desktop }: { layers: LayerState; onLayer: (id: LayerId) => void; desktop: boolean }) {
  return (
    <BoxFrame title={Z.box.layers} source={null} desktop={desktop} straight={false} testId="v2d-layers">
      <ul className="v2d-toggles">
        {LIST_LAYERS.map((l) => (
          <li key={l.id}>
            <button type="button" className="v2d-toggle" aria-pressed={layers[l.id]} data-on={layers[l.id] ? '1' : undefined} onClick={() => onLayer(l.id)} data-testid={`v2d-layer-${l.id}`}>
              <span aria-hidden="true">{l.icon}</span>
              {L.layers[l.id]}
            </button>
          </li>
        ))}
      </ul>
    </BoxFrame>
  );
}

export default function ListDetail({ target, fields, today, desktop, checked, cartFull, onCart, faved, onFav, onClose, layers, onLayer }: ListDetailProps) {
  const ids = targetIds(target);
  const row = target.row;
  const rows = compareRows(target, fields);
  const { total, ok } = summaryCounts(rows);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const cmpId = useId();
  const startY = useRef<number | null>(null);
  const facts = useFacts(ids.url_id);
  // 열릴 때 제목으로(돌려주는 것은 부르는 쪽) — 그려지는 그 순간에(layout effect: 지연 묶음이 늦게 붙어도 포커스가 몸에 남지 않게)
  useLayoutEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [ids.cx_id]);

  const years = builtYears(row, today);
  const commuteCond = target.kind === 'item' ? target.item.conds.find((c) => c.id === 'commute') : undefined;
  const commuteMin = commuteCond && typeof commuteCond.value === 'number' ? commuteCond.value : null;
  const boxes = infoBoxes({
    facts,
    built: years !== null && row?.approved_year ? { year: row.approved_year, age: years } : null,
    households: row?.households ?? null,
    commuteMin,
  });
  const permit = hasPermit(row);
  const regExcluded = target.kind === 'excluded' && target.item.reasons.some((r) => r.code === 'REG');
  const addBlocked = !checked && cartFull;

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    startY.current = e.clientY;
  };
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    if (startY.current === null) return;
    const dy = e.clientY - startY.current;
    startY.current = null;
    if (dy >= SHEET_DRAG_PX) onClose();
  };

  return (
    <div className={`v2d ${desktop ? 'v2d--desk' : 'v2d--mob'}`} data-testid="v2-detail" data-cx={ids.cx_id} data-kind={target.kind} role={desktop ? undefined : 'dialog'} aria-modal={desktop ? undefined : true} aria-label={desktop ? undefined : ids.name}>
      {desktop ? (
        <div className="v2d-topbar">
          <button type="button" className="v2d-back" onClick={onClose} data-testid="v2d-back">
            {D.backToList}
          </button>
          <span className="v2d-topbar__name" data-role="name">
            {ids.name}
          </span>
        </div>
      ) : (
        <button type="button" className="v2d-handle" aria-label={D.sheetDown} onClick={onClose} onPointerDown={down} onPointerUp={up} data-testid="v2d-handle">
          <span className="v2d-handle__grip" aria-hidden="true" />
        </button>
      )}
      <div className="v2d-scroll">
        <header className="v2d-head">
          <h1 ref={titleRef} tabIndex={-1} className="v2d-title" data-role="name" data-testid="v2d-title">
            {ids.name}
          </h1>
          {row && (
            <p className="v2d-sub" data-copy="card-line">
              <span data-role="name">{row.dong_name}</span> · {ids.type === 'officetel' ? plain.profile.types.officetel : plain.profile.types.apartment}
            </p>
          )}
          <p className="v2d-summary" data-copy="desc" data-testid="v2d-summary">
            {total > 0 ? D.summary(total, ok) : D.summaryNone}
          </p>
        </header>

        <PriceSection target={target} facts={facts} />

        {rows.length > 0 && (
          <section className="v2d-sec" aria-labelledby={cmpId}>
            <h2 id={cmpId} className="v2d-box__title" data-copy="box-title">
              {D.cmpTitle}
            </h2>
            <ul className="v2d-cmp" data-testid="v2d-cmp">
              {rows.map((r) => (
                <li key={r.key} className="v2d-cmp__row" data-key={r.key} data-state={r.state}>
                  <span className="v2d-cmp__name" data-copy="card-line">
                    {r.label ?? D.cmp[r.key as keyof typeof D.cmp]}
                  </span>
                  <StatusBadge kind={r.state} withMark>
                    {D.state[r.state]}
                  </StatusBadge>
                  {r.why && (
                    <span className="v2d-cmp__why" data-copy="card-line">
                      {r.why}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {boxes.map((b) => (
          <BoxFrame key={b.key} title={b.title} source={b.source} desktop={desktop} straight={b.straight} testId={`v2d-box-${b.key}`}>
            <FactLines lines={b.lines} />
          </BoxFrame>
        ))}

        <ZoningBox pnu={row?.pnu_list[0] ?? null} desktop={desktop} />

        {layers && onLayer && <LayerBox layers={layers} onLayer={onLayer} desktop={desktop} />}

        <section className="v2d-sec v2d-more">
          {(permit || regExcluded) && (
            <div className="v2d-permit" data-testid="v2d-permit">
              <MoreRow status="no" title={plain.detail.more.regulation.title} bullets={[...plain.detail.more.regulation.bullets, ...(regExcluded ? [reasonText('REG')] : [])]} />
              {permitRuleUnverified(target) && (
                <span className="v2d-permit__badge" data-testid="v2d-unverified">
                  <StatusBadge kind="unknown">{D.permitBadge}</StatusBadge>
                </span>
              )}
            </div>
          )}
          <div data-testid="v2d-check">
            <MoreRow status="ok" title={D.checkTitle} bullets={D.checkBullets} />
          </div>
        </section>

        <footer className="v2d-foot">
          <p data-copy="card-line">{D.asOf(dot(today))}</p>
          <p data-copy="card-line">{D.sources}</p>
          <p data-copy="card-line">{D.reference}</p>
        </footer>
      </div>

      <div className="v2d-bar" data-testid="v2d-bar">
        {addBlocked && (
          <p className="v2d-bar__why" data-copy="card-line" id={`${cmpId}-full`}>
            {D.cartFullWhy}
          </p>
        )}
        {checked && (
          // DS7-1: 담은 상태면 요청 화면으로 가는 보조 링크
          <Link to="/check/new" className="v2d-bar__req" data-copy="card-line" data-testid="v2d-request">
            {D.cart.request} →
          </Link>
        )}
        <div className="v2d-bar__btns">
          <Button variant="primary" size="md" full onClick={onCart} disabled={addBlocked} aria-describedby={addBlocked ? `${cmpId}-full` : undefined} aria-pressed={checked} data-testid="v2d-cart">
            {checked ? D.cartRemove : D.cartAdd}
          </Button>
          <button type="button" className="v2d-heart" aria-pressed={faved} aria-label={faved ? D.heartOn : D.heartOff} onClick={onFav} data-testid="v2d-heart">
            <span aria-hidden="true">{faved ? '♥' : '♡'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
