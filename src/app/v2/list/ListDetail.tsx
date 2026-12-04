/**
 * DS6-1 새 단지 상세(시안 dash-D2-detail 스타일) — `/list?c=<url_id>&d=1`. 지연 묶음(`/list`를 연 뒤, 상세를 열 때만 받음 — D423).
 * 데스크톱: 왼쪽 유리 패널 내용이 목록 → 상세(위 고정 바 "← 목록" + 단지명). 모바일: 전체 높이 시트(손잡이를 내리면 닫힘 — 고른 단지 카드로).
 * 아래 고정 바: 확인 담기(담았으면 빼기) + 찜. 계산은 detailModel(엔진 결과 읽기만), 문구는 copy/plainDetail·plainZoning.
 * DS5-1(D448·D455~D459): 머리 → **가격**(최근 실거래가 크게 → 평수별 최근 거래 → 자세히에 최근 거래 3건) → 내 조건과 비교 →
 *   정보 박스(교육·교통·단지 정보 — 사실 파일을 읽기만) → 이 땅에 걸린 구역(누르면 따로 받는 묶음) → 지도에 같이 보기(지도 레이어 버튼과 같은 상태).
 * 숫자: 가격은 priceView 한 곳(공공 가격 단위값 없음 — H-67), 거리는 직선거리, 규칙 숫자 없음(허가 규칙이 확인 전이면 '확인 전' 배지).
 */
import { Fragment, lazy, Suspense, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { plainDetail as D } from '../../../copy/plainDetail';
import { plain } from '../../../copy/plain';
import type { IntakeFields } from '../../../domain/intakeStored';
import type { ComplexFactsFile } from '../../../engine/facts/types';
import type { Purpose } from '../../../domain/purpose';
import { complexFactsPath } from '../../../data/complexMaster';
import { createJsonLoader, type JsonLoader } from '../../../data/loadJson';
import type { z } from 'zod';
import Button from '../../../ui/Button';
import StatusBadge from '../../../ui/StatusBadge';
import { SHEET_DRAG_PX } from '../../../ui/sheetRules';
import { builtYears, type LayerId, type LayerState } from './listV2Model';
import { PRICE_COPY, priceView, tradeLines } from './priceView';
import { FLOW_COPY, flowPoints, yearCompare, yearLine } from './priceFlow';
import { AFFORD_COPY, AFFORD_LOAN_COPY, AFFORD_PROFILE_PATH, affordLoanOf, affordLoanText, affordOf, affordText } from './affordView';
import { compareRows, summaryCounts, targetIds, type DetailTarget } from './detailModel';
import Disclosure from './Disclosure';
import { FitDot } from './PriceCard';
import { HelpTip } from '../HelpTip';
import { FitMoneyContext } from './fitMapModel';
import { toFitColor } from '../../../engine/listup/color';
import { DETAIL_FIRST, type DetailSection } from './detailSections';
import { LISTING_USE_OF } from '../../../domain/intakeProfile';
import type { DetailLowerProps } from './DetailLower';
import { topicRows, type Topic } from './detailTopics';
import { plainGroups as G } from '../../../copy/plainGroups';
import { rowExclusiveM2, rowPyeongText, rowSupplyM2 } from './rowPyeong';
import './listDetail.css';
// 박스·펼침 줄 모양(가격 구역의 펼침 줄도 씀 — 아래쪽 덩어리를 받기 전에도 같은 모양)
import './infoBox.css';

// 구역 순서 배열은 detailSections.ts 한 곳(DS5-5 C — 늦게 받는 덩어리도 같이 읽음)
export { DETAIL_SECTIONS, type DetailSection } from './detailSections';

/** DS5-2(D474) 가격 흐름 그래프·전세·월세는 펼칠 때만 받는 따로 묶음 */
const PriceFlowBody = lazy(() => import('./PriceFlowBody'));
const RentBody = lazy(() => import('./DetailMoreBody').then((m) => ({ default: m.RentBody })));

/**
 * DS5-5 C(D507) 아래쪽 구역(용도지역·개발 계획·교육·생활·교통·단지 정보·중개사무소·지도에 같이 보기·확인·내 AI)은 따로 받는 덩어리.
 * 이 파일(상세)이 받아지는 순간 미리 받기를 시작한다 — 상세가 그려질 때쯤 이미 받아 있어 구역이 늦게 뜨지 않는다.
 */
let lowerPromise: Promise<typeof import('./DetailLower')> | null = null;
const lowerOnce = () => (lowerPromise ??= import('./DetailLower'));
const DetailLower = lazy(lowerOnce);
void lowerOnce();

const hasRentFacts = (f: ComplexFactsFile | null) => !!f?.facts.some((x) => /^rent\.[^.]+\.(jeonse_median|recent)$/.test(x.id) && x.value !== null);

function AffordBox({ fields, priceMan }: { fields: IntakeFields; priceMan: number | null }) {
  const a = affordOf(fields, priceMan);
  // DS10 S12(D542, D13) 대출 칸 — 지도 "대출 더해 보기"를 켠 사람만(목록과 같은 기기 안 돈 구간, 꺼져 있으면 loan false라 그리지 않음)
  const money = useContext(FitMoneyContext);
  const al = a.kind === 'short' ? affordLoanOf(priceMan, money) : null;
  return (
    <div className="v2d-afford" data-testid="v2d-afford" data-kind={a.kind}>
      <h3 className="v2d-afford__title" data-copy="box-title">
        {AFFORD_COPY.title}
      </h3>
      <p className="v2d-afford__main" data-copy="card-line" data-testid="v2d-afford-main">
        {affordText(a)}
      </p>
      {/* DS10 S12-4(D575) 대출 칸은 접힌 한 줄(S11 처음 보이는 글 절반 이하 유지) — 값은 이 기기 안에서만 그대로 */}
      {al && (
        <details className="v2d-afford__fold" data-testid="v2d-afford-loan">
          <summary className="v2d-bands__sum" data-copy-role="disclosure">
            {AFFORD_LOAN_COPY.fold}
          </summary>
          <p className="v2d-afford__loan" data-copy="card-line" data-testid="v2d-afford-loan-line" data-kind={al.kind}>
            {affordLoanText(al)}
          </p>
        </details>
      )}
      {a.kind === 'noCash' && (
        <Link to={AFFORD_PROFILE_PATH} className="v2d-afford__link" data-testid="v2d-afford-link">
          {AFFORD_COPY.noCashLink} →
        </Link>
      )}
      {/* DS10 S11(D540) 견준 기준·대출 안내·참고용은 "?" 안으로(처음 보이는 글은 결과 한 줄) */}
      <HelpTip
        title={AFFORD_COPY.title}
        testId="v2d-afford-help"
        inline
        bullets={[
          ...(a.kind !== 'noCash' && a.kind !== 'noPrice' ? [AFFORD_COPY.basis(a.lowEok)] : []),
          ...(al ? [`${AFFORD_LOAN_COPY.basis} (${AFFORD_COPY.loanBadge})`] : a.kind !== 'noCash' ? [`${AFFORD_COPY.loan} (${AFFORD_COPY.loanBadge})`] : []),
          AFFORD_COPY.reference,
        ]}
      />
    </div>
  );
}

/** DS12-B B3(D591) 비교 한 줄 — 줄 전체가 단추(44px 이상), 펼치면 그 주제의 정보(아래쪽 덩어리 — 펼쳐야 보임) */
function TopicRow({ topic: t, lower, extra }: { topic: Topic; lower: Omit<DetailLowerProps, 'parts'>; extra?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <li className="v2d-cmp__row v2d-trow" data-key={t.key} data-state={t.state ?? undefined} data-open={open ? '1' : undefined}>
      {/* 줄 전체가 펼침 단추(글 검사에서는 "펼침 줄" — 버튼 글 한도 밖) */}
      <button type="button" className="v2d-trow__btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)} data-copy-role="disclosure" data-testid={`v2d-row-${t.key}`}>
        <span className="v2d-trow__mark">
          {t.state && (
            <StatusBadge kind={t.state} withMark>
              <span className="pb-sr">{D.state[t.state]}</span>
            </StatusBadge>
          )}
        </span>
        <span className="v2d-cmp__name v2d-trow__label" data-copy="card-line">
          {t.label}
        </span>
        {t.result && (
          <strong className="v2d-trow__result" data-tone={t.danger ? 'danger' : undefined} data-testid={`v2d-row-${t.key}-result`}>
            {t.result}
          </strong>
        )}
        {/* 펼침 화살표는 그림(CSS — aria-expanded 따라, D540) */}
        <span className="v2d-trow__more">{G.more}</span>
      </button>
      {/* 펼친 안은 "더보기" 안(전문 용어는 여기서만 — 글 검사 규칙) */}
      <div id={id} className="v2d-trow__body" hidden={!open} data-more="body" data-more-kind="box" data-testid={`v2d-row-${t.key}-body`}>
        {t.why && t.why !== t.result && (
          <p className="v2d-note" data-copy="card-line">
            {t.why}
          </p>
        )}
        {extra}
        {t.parts.length > 0 && (
          <Suspense fallback={null}>
            <DetailLower {...lower} parts={t.parts} />
          </Suspense>
        )}
      </div>
    </li>
  );
}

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
  /** DS10 보충 2(D538) 좁은 창에서 지도 구역 카드가 열려 있음 → 시트를 낮게(카드가 시트 위에 보이게), 닫히면 원래 높이 */
  low?: boolean;
  /** DS10 S10(D539) 내 AI에게 묻기 글: 목적·조건 이름(돈 제외 — askCondNames) */
  purpose?: Purpose;
  askConds?: readonly string[];
  /** DS11 T0(D578) 확인된 조건 없이 들어옴 — n/m·예산 줄 대신 안내 한 줄 + [조건 넣기](색 점은 master라 원래 없음) */
  noCond?: boolean;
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

function PriceSection({ target, facts, fields, noCond }: { target: DetailTarget; facts: ComplexFactsFile | null; fields: IntakeFields; noCond: boolean }) {
  const row = target.row;
  const prefer = target.kind === 'item' ? target.item.fitAreas : [];
  const pv = priceView(row, prefer);
  const lines = tradeLines(row).slice(0, 3);
  const flow = flowPoints(facts);
  const flowBand = pv.trade?.band ?? null;
  const yc = flowBand ? yearCompare(flow.byBand.get(flowBand) ?? [], flow.asOf) : null;
  return (
    <section className="v2d-sec v2d-pricebox" data-testid="v2d-price">
      {/* DS12-B B3(D591) 가격 한 줄은 머리로 — 여기는 "가격·거래"(펼치면 거래 더 보기 · 예산 줄이 없을 때만 살 수 있나). 제목이 곧 펼침 줄(글 절반 이하) */}
      <h2 className="v2d-box__title pb-sr">{G.priceTradeTitle}</h2>
      {/* DS10 S11(D540) 거래 수·면적은 마우스 올림·읽기 프로그램에(눈에는 가격 한 줄) — 평형별 줄 안에 같은 사실이 있음 */}
      {pv.main && pv.meta && (
        <p className="v2d-price__meta pb-sr" data-copy="meta">
          {pv.meta}
        </p>
      )}
      {/* DS10 S11(D540) 추정 시세·평형별 최근 거래·한 해 전 비교·가격 흐름·전세·월세는 접힌 "가격 더 보기" 하나 안(처음 보이는 글은 가격 한 줄) */}
      {(pv.estimate || lines.length > 0 || yc || (flow.asOf && flow.byBand.size > 0) || hasRentFacts(facts)) && (
        <details className="v2d-bands" data-testid="v2d-price-more">
          <summary className="v2d-bands__sum v2d-bands__sum--title" data-copy-role="disclosure">
            {G.priceTradeTitle}
          </summary>
          {pv.estimate && (
            <p className="v2d-price__est" data-more="body" data-testid="v2d-price-est">
              {pv.estimate}
            </p>
          )}
          {lines.length > 0 && (
            <ul className="v2d-facts" data-testid="v2d-trade-lines">
              {lines.map((l) => (
                <li key={l.band} className="v2d-fact" data-more="body">
                  <span className="v2d-fact__label">{l.label}</span>
                  <strong className="v2d-fact__value">{l.text}</strong>
                </li>
              ))}
            </ul>
          )}
          {yc && (
            <p className="v2d-flow" data-more="body" data-testid="v2d-flow" data-kind={yc.kind}>
              {yearLine(yc)}
              {yc.kind === 'unknown' && ` · ${D.unknownMark}`}
            </p>
          )}
          {flow.asOf && flow.byBand.size > 0 && (
            <Disclosure label={FLOW_COPY.more} testId="v2d-flow-more" loading={FLOW_COPY.loading}>
              {() => <PriceFlowBody byBand={flow.byBand} asOf={flow.asOf!} band={flowBand} />}
            </Disclosure>
          )}
          {hasRentFacts(facts) && (
            <div className="v2d-group" data-testid="v2d-rent">
              <Disclosure label={D.rentOpen} testId="v2d-rent-open" loading={D.moreLoading}>
                {() => <RentBody facts={facts!} band={flowBand} />}
              </Disclosure>
            </div>
          )}
        </details>
      )}
      {!noCond && <AffordBox fields={fields} priceMan={pv.trade?.p ?? null} />}
    </section>
  );
}

export default function ListDetail({ target, fields, today, desktop, checked, cartFull, onCart, faved, onFav, onClose, layers, onLayer, low = false, purpose, askConds, noCond = false }: ListDetailProps) {
  const ids = targetIds(target);
  const fitMoney = useContext(FitMoneyContext);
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
  const built = years !== null && row?.approved_year ? { year: row.approved_year, age: years } : null;
  const addBlocked = !checked && cartFull;

  const lowerProps: Omit<DetailLowerProps, 'parts'> = {
    target,
    facts,
    desktop,
    built,
    commuteMin,
    name: ids.name,
    cxId: ids.cx_id,
    officetel: ids.type === 'officetel',
    layers,
    onLayer,
    use: fields.use?.value ? LISTING_USE_OF[fields.use.value as keyof typeof LISTING_USE_OF] : 'live',
    purpose,
    askConds,
    today,
  };
  const topics = topicRows(rows, row, facts);
  const headPv = priceView(row, target.kind === 'item' ? target.item.fitAreas : []);

  /** 앞쪽 구역 그리기(순서는 detailSections.ts 한 곳 — 나머지는 DetailLower) */
  const sec: Partial<Record<DetailSection, () => ReactNode>> = {
    price: () => <PriceSection target={target} facts={facts} fields={fields} noCond={noCond || topics.some((t) => t.key === 'budget')} />,
    // DS12-B B3(D591) 내 조건과 비교 = 줄마다 "기호 이름 결과 자세히 ⌄" — 펼치면 그 주제의 정보(옛 박스)가 줄 아래에
    cmp: () => (
      <section className="v2d-sec" aria-labelledby={cmpId}>
        <h2 id={cmpId} className="v2d-box__title" data-copy="box-title">
          {D.cmpTitle}
        </h2>
        <ul className="v2d-cmp" data-testid="v2d-cmp">
          {topics.map((t) => (
            // "살 수 있나"는 예산 줄을 펼친 안(첫 화면 글 절반 이하 — S11 규칙)
            <TopicRow key={t.key} topic={t} lower={lowerProps} extra={t.key === 'budget' && !noCond ? <AffordBox fields={fields} priceMan={headPv.trade?.p ?? null} /> : undefined} />
          ))}
        </ul>
      </section>
    ),
  };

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
    <div className={`v2d ${desktop ? 'v2d--desk' : 'v2d--mob'}${!desktop && low ? ' v2d--low' : ''}`} data-testid="v2-detail" data-low={!desktop && low ? '1' : undefined} data-cx={ids.cx_id} data-kind={target.kind} role={desktop ? undefined : 'dialog'} aria-modal={desktop ? undefined : true} aria-label={desktop ? undefined : ids.name}>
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
            {/* DS9 R1 지도·카드와 같은 색 점(같은 함수 toFitColor) — 리스트에 없는 단지(master)는 점 없음 */}
            {target.kind !== 'master' && <FitDot color={toFitColor(target.item, fitMoney)} />}
            {ids.name}
          </h1>
          {row && (
            <p className="v2d-sub" data-copy="card-line">
              {/* DS12-B(D591) 집 종류는 읽기 프로그램에(눈에는 동 — 첫 화면 글 절반 이하) */}
              <span data-role="name">{row.dong_name}</span>
              <span className="pb-sr"> · {ids.type === 'officetel' ? plain.profile.types.officetel : plain.profile.types.apartment}</span>
            </p>
          )}
          {/* DS12-B B2·B3(D590·D591) 머리 = 이름 · 가격(굵게) · 평수 범위 · n/m */}
          <div className="v2d-head__price">
            {headPv.main ? (
              <p className={`v2d-price${headPv.old ? ' v2d-price--old' : ''}`} data-copy="card-line" data-testid="v2d-price-main" data-old={headPv.old ? '1' : undefined} title={headPv.meta ?? undefined}>
                {headPv.main}
              </p>
            ) : (
              <p className="v2d-price v2d-price--none" data-copy="card-line" data-testid="v2d-price-none">
                {headPv.gap ?? PRICE_COPY.none} · {D.unknownMark}
              </p>
            )}
            <span className="v2pc__area v2d-head__area" data-role="name" data-first-text="result" data-testid="v2d-area-range">
              {rowPyeongText(row)}
              {/* DS12-C C0-1(D596) "전용" 글자 대신 ⓘ 하나 — 평수 기준 */}
              {row && rowSupplyM2(row).length === 0 && rowExclusiveM2(row).length > 0 && <HelpTip title={G.pyeongHelpTitle} testId="v2d-area-help" inline bullets={[G.pyeongNote]} />}
            </span>
          </div>
          {/* DS10 S12(D543, PARITY D12) 판정 기준 보기 — n/m 요약을 누르면(기본 접힘) 조건마다 한 줄: 이름 · 기호(✓ ✕ ?) + 맞아요/아니에요/확인 불가 · 까닭.
              규칙 숫자는 쓰지 않는다(조건 이름·까닭 글만 — rules.yaml 값은 '확인 전' 배지 자리에서만) */}
          {noCond ? (
            <div className="v2d-nocond" data-testid="v2d-nocond">
              <p className="v2d-nocond__line" data-copy="desc">
                {D.noCond}
              </p>
              <Link to="/start" className="pb-button pb-button--glass pb-button--sm" data-pb="button" data-testid="v2d-nocond-start">
                {D.noCondStart}
              </Link>
            </div>
          ) : total > 0 ? (
            <details className="v2d-criteria" data-testid="v2d-criteria">
              <summary className="v2d-summary" data-copy="desc" data-testid="v2d-summary">
                {D.summary(total, ok)}
              </summary>
              <ul className="v2d-criteria__rows" data-testid="v2d-criteria-rows" aria-label={D.criteriaLabel}>
                {rows.map((r) => (
                  <li key={r.key} className="v2d-criteria__row" data-key={r.key} data-state={r.state} data-more="body">
                    <span className="v2d-criteria__name">{r.label ?? D.cmp[r.key as keyof typeof D.cmp]}</span>
                    <StatusBadge kind={r.state} withMark>
                      {D.state[r.state]}
                    </StatusBadge>
                    {r.why && <span className="v2d-criteria__why">{r.why}</span>}
                  </li>
                ))}
              </ul>
            </details>
          ) : (
            <p className="v2d-summary" data-copy="desc" data-testid="v2d-summary">
              {D.summaryNone}
            </p>
          )}
        </header>

        {DETAIL_FIRST.map((s) => (
          <Fragment key={s}>{sec[s]?.()}</Fragment>
        ))}
        {/* DS5-5 C(D507) 아래쪽 덩어리 — DS12-B(D591)부터 모든 구역(내 AI에게 묻기 포함)은 비교 줄 안(그 밖의 정보) */}

        {/* DS10 S11(D540) 하단 안내는 접힌 한 줄 "참고용 정보예요 · 자세히" */}
        <footer className="v2d-foot">
          <details className="v2d-foot__more" data-testid="v2d-foot-more">
            <summary data-copy="card-line">{D.footNote}</summary>
            <p data-more="body">{D.asOf(dot(today))}</p>
            <p data-more="body">{D.sources}</p>
            <p data-more="body">{D.reference}</p>
          </details>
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
            {/* DS10 S11(D540) 하트는 그림(CSS — aria-pressed 따라 ♡/♥), 이름은 aria-label */}
          </button>
        </div>
      </div>
    </div>
  );
}
