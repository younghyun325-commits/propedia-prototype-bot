/**
 * DS5-5 C(D507) 새 단지 상세의 아래쪽 구역 — 따로 받는 덩어리. 상세(ListDetail)가 열리는 순간 미리 받기 시작해 늦게 뜨지 않게 한다.
 * 그리는 구역·순서는 detailSections.ts `DETAIL_LOWER`(= DETAIL_SECTIONS에서 머리·가격·비교를 뺀 나머지, 순서 그대로).
 * 구역 내용·문구·동작은 DS5-4까지의 ListDetail 그대로 옮겼다(새로 더한 것: 근처 중개사무소·내 AI에게 묻기 — DS5-5 A).
 */
import { Fragment, lazy, Suspense, useContext, useId, useState, type ReactNode } from 'react';
// DS10 S9(D537) 나에게 중요한 것 — v5.2 목적 규칙 함수가 커서 따로 받는 덩어리(아래쪽 덩어리 11KB 상한 유지)
const PurposeBox = lazy(() => import('./PurposeBox'));
/** DS12-B B5(D593) 숨김 스위치 — 되살리려면 true(코드·자료는 남아 있음) */
export const SHOW_PURPOSE_BOX = false as boolean;
import { FitMoneyContext } from './fitMapModel';
import { toFitColor, type ListupColor } from '../../../engine/listup/color';
import type { UseKind } from '../../../engine/opportunity';
import type { Purpose } from '../../../domain/purpose';
import { plainDetail as D } from '../../../copy/plainDetail';
import { plainZoning as Z, sourceLine } from '../../../copy/plainZoning';
import type { ComplexFactsFile } from '../../../engine/facts/types';
import { mcpUrl } from '../../../lib/mcpUrl';
import MoreRow from '../../../ui/MoreRow';
import { plainList as L } from '../../../copy/plainList';
import { hasPermit, reasonText, LIST_LAYERS, type LayerId, type LayerState } from './listV2Model';
import { layerIcon } from './layerPanel';
import type { DetailTarget } from './detailModel';

/** 그 단지에 걸린 규칙 상태 — 허가 구역이면 엔진이 남긴 확인 상태(확인 전이면 배지). DS14-A: 이 구역만 써서 여기로(옛 detailModel) */
function permitRuleUnverified(t: DetailTarget): boolean {
  if (t.kind === 'item') return t.item.ruleStatus === 'unverified';
  if (t.kind === 'excluded') return t.item.reasons.some((r) => r.code === 'REG' && r.rule_status === 'unverified');
  return false;
}
import { infoBoxes } from './infoBoxes';
import { BoxFrame, FactLines } from './InfoBoxView';
import { redevView } from './redevView';
import RedevBox from './RedevBox';
import PermitBox from './PermitBox';
import OfficialLink from './OfficialLink';
import { ZONING_SOURCE_URL } from '../../../domain/officialDocs';
import Disclosure from './Disclosure';
import { askAiLinkText } from './askAiLink';
import { DETAIL_LOWER, type DetailSection } from './detailSections';

/** D459 구역 목록·설명은 "구역 보기"를 누를 때만 받는 따로 묶음 */
const ZoningBody = lazy(() => import('./ZoningBody'));
const AreaBody = lazy(() => import('./DetailMoreBody').then((m) => ({ default: m.AreaBody })));
/** DS10 S12 펼칠 때만 받는 묶음(공시지가 흐름·학원 구성·위치) */
const LandHistoryBody = lazy(() => import('./DetailExtraBody').then((m) => ({ default: m.LandHistoryBody })));
const AcademyBody = lazy(() => import('./DetailExtraBody').then((m) => ({ default: m.AcademyBody })));
const WhereBody = lazy(() => import('./DetailExtraBody').then((m) => ({ default: m.WhereBody })));
const PreviousRecord = lazy(() => import('./DetailExtraBody').then((m) => ({ default: m.PreviousRecord })));
const FloorplanLinks = lazy(() => import('./DetailExtraBody').then((m) => ({ default: m.FloorplanLinks })));
/** DS5-5 A(D503) 근처 중개사무소는 펼칠 때만(brokers.json도 그때 한 번) */
const BrokersBody = lazy(() => import('./BrokersBody'));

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
        {/* DS10 S6(D534): 구역 줄은 모두 같은 원자료(토지이용계획)라 원문 링크는 한 번 */}
        {open && <OfficialLink url={ZONING_SOURCE_URL} testId="v2d-zoning-official" label={Z.box.zoning} />}
      </div>
    </BoxFrame>
  );
}

/**
 * DS12-C C5(D603) 늘 켜진 레이어·법령 이름 — layerPanel·plainLayers와 같은 값(tests/ds12/c2-c5-map이 대조).
 * 이 덩어리는 미리 받는 11KB 상한이라 두 모듈을 가져오지 않고 값만 둔다.
 */
export const DETAIL_HIDDEN_LAYERS: readonly LayerId[] = ['complex', 'area', 'redev'];
export const DETAIL_LEGAL_NAMES: Partial<Record<LayerId, string>> = { zoning: '용도지역', district: '지구단위계획구역' };

function LayerBox({ layers, onLayer, desktop }: { layers: LayerState; onLayer: (id: LayerId) => void; desktop: boolean }) {
  return (
    <BoxFrame title={Z.box.layers} source={null} desktop={desktop} straight={false} testId="v2d-layers">
      <ul className="v2d-toggles">
        {/* DS12-C C5(D603) 늘 켜진 레이어(단지·단지 경계·개발 계획)는 빼고, 법령 이름은 그대로(용어 규칙 밖) */}
        {LIST_LAYERS.filter((l) => !DETAIL_HIDDEN_LAYERS.includes(l.id)).map((l) => (
          <li key={l.id}>
            <button type="button" className="v2d-toggle" aria-pressed={layers[l.id]} data-on={layers[l.id] ? '1' : undefined} onClick={() => onLayer(l.id)} data-testid={`v2d-layer-${l.id}`}>
              <span aria-hidden="true">{layerIcon(l.id, l.icon)}</span>
              {DETAIL_LEGAL_NAMES[l.id] ? <span data-proper-noun="">{DETAIL_LEGAL_NAMES[l.id]}</span> : L.layers[l.id]}
            </button>
          </li>
        ))}
      </ul>
    </BoxFrame>
  );
}

/**
 * DS5-5 A(D503) 근처 중개사무소 박스 — 구역 박스처럼 "보기 ⌄"를 누르면 따로 덩어리(목록)를 받는다.
 * 펼친 목록은 박스 본문(처음 4줄 + 자세히 — 박스당 4줄 원칙)이라 더보기(개조식 3줄) 표시를 달지 않는다.
 */
function BrokersBox({ row, desktop }: { row: NonNullable<DetailTarget['row']>; desktop: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <BoxFrame title={D.brokers.title} source={sourceLine('brokers', null)} desktop={desktop} straight testId="v2d-brokers">
      <button type="button" className="v2d-linkbtn" aria-expanded={open} aria-controls={id} data-copy-role="disclosure" onClick={() => setOpen((v) => !v)} data-testid="v2d-brokers-open">
        {open ? Z.close : D.brokers.open}
        <span aria-hidden="true">{open ? ' ⌃' : ' ⌄'}</span>
      </button>
      <div id={id} hidden={!open}>
        {open && (
          <Suspense fallback={<p className="v2d-note" data-copy="meta">{D.brokers.loading}</p>}>
            <BrokersBody row={row} />
          </Suspense>
        )}
      </div>
    </BoxFrame>
  );
}

/** DS5-5 A(D504) → DS10 S10(D539) 맨 아래 작은 링크 — 질문 한 줄·단지 이름·id·목적·조건 이름(돈 제외) 복사 */
function AskAi({ name, cxId, purpose, conds }: { name: string; cxId: string; purpose?: Purpose; conds?: readonly string[] }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const text = askAiLinkText({ name, cxId, mcp: mcpUrl(), purpose, conds });
  const copy = () => {
    const w = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!w) return setState('failed');
    w.writeText(text).then(
      () => setState('copied'),
      () => setState('failed'),
    );
  };
  return (
    <div className="v2d-ai" data-testid="v2d-ai">
      <button type="button" className="v2d-ai__link" onClick={copy} data-copy-role="text-link" data-testid="v2d-ai-link">
        {D.ai.link}
      </button>
      {state !== 'idle' && (
        <p className="v2d-note" data-copy="card-line" role="status" data-testid="v2d-ai-status">
          {state === 'copied' ? D.ai.copied : D.ai.failed}
        </p>
      )}
      {state === 'failed' && (
        <textarea className="v2d-ai__text" readOnly value={text} aria-label={D.ai.link} rows={4} data-testid="v2d-ai-text" />
      )}
    </div>
  );
}

export interface DetailLowerProps {
  target: DetailTarget;
  facts: ComplexFactsFile | null;
  desktop: boolean;
  /** 지은 해·몇 년(머리에서 계산한 값 그대로) */
  built: { year: number; age: number } | null;
  commuteMin: number | null;
  name: string;
  /** 정식 단지 id(내 AI에게 묻기 글에 넣음) */
  cxId: string;
  officetel: boolean;
  layers?: LayerState;
  onLayer?: (id: LayerId) => void;
  /** DS10 S9 활용 방식(나에게 중요한 것 요약 틀 — 원정 투자자 전세·월세) */
  use?: UseKind;
  /** DS10 S10(D539) 내 AI에게 묻기 글: 목적·조건 이름(돈 제외) */
  purpose?: Purpose;
  askConds?: readonly string[];
  /** DS12-B B3(D591) 그릴 구역만(없으면 모두) */
  parts?: readonly DetailSection[];
  /** DS12-B B4(D592) 자료 기준일(YYYY-MM-DD) — 토지거래허가구역 기간 안내 */
  today?: string;
}

export default function DetailLower({ target, facts, desktop, built, commuteMin, name, cxId, officetel, layers, onLayer, use = 'live', purpose, askConds, parts, today = '' }: DetailLowerProps) {
  const row = target.row;
  const fitMoney = useContext(FitMoneyContext);
  const color: ListupColor = target.kind === 'master' ? 'gray' : toFitColor(target.item, fitMoney);
  const priceFail = target.kind === 'excluded' && target.item.reasons.some((r) => r.code === 'PRICE');
  const boxes = infoBoxes({ facts, built, households: row?.households ?? null, commuteMin });
  const permit = hasPermit(row);
  const regExcluded = target.kind === 'excluded' && target.item.reasons.some((r) => r.code === 'REG');

  const box = (key: string) => {
    const b = boxes.find((x) => x.key === key);
    if (!b) return null;
    return (
      <BoxFrame title={b.title} source={b.source} desktop={desktop} straight={b.straight} testId={`v2d-box-${b.key}`}>
        <FactLines lines={b.lines} extra={b.more} />
        {key === 'info' && facts && (
          <div className="v2d-group" data-testid="v2d-area">
            <Disclosure label={D.areaOpen} testId="v2d-area-open" loading={D.moreLoading}>
              {() => (
                <>
                  <AreaBody facts={facts} type={officetel ? 'officetel' : 'apt'} prefer={target.kind === 'item' ? target.item.fitAreas : []} />
                  {/* DS10 S12(D548) 평면도 — 기록이 있을 때만 출처 카드(공식·권리 확인된 링크) */}
                  <FloorplanLinks cxId={cxId} />
                </>
              )}
            </Disclosure>
          </div>
        )}
        {key === 'info' && (
          <Suspense fallback={null}>
            <PreviousRecord cxId={cxId} />
          </Suspense>
        )}
        {/* DS10 S12(D545·D546) 펼칠 때만 받는 묶음 — 공시지가 흐름 · 학원 구성 */}
        {key === 'official' && (
          <div className="v2d-group" data-testid="v2d-land">
            <Disclosure label={Z.official.history} testId="v2d-land-open" loading={Z.official.loading}>
              {() => <LandHistoryBody cxId={cxId} />}
            </Disclosure>
          </div>
        )}
        {key === 'edu' && facts?.facts.some((x) => x.id === 'edu.academy.r1km' && x.value !== null) && (
          <div className="v2d-group" data-testid="v2d-academy">
            <Disclosure label={D.academy.open} testId="v2d-academy-open" loading={D.academy.loading}>
              {() => <AcademyBody cxId={cxId} />}
            </Disclosure>
          </div>
        )}
      </BoxFrame>
    );
  };
  const sec: Partial<Record<DetailSection, () => ReactNode>> = {
    // DS12-B B5(D593) "나에게 중요한 것"은 영현 님 요청으로 숨김 — PurposeBox.tsx·목적 값(v19)은 그대로 두고 그리지 않음
    mine: () => (SHOW_PURPOSE_BOX ? <Suspense fallback={null}><PurposeBox row={row} color={color} priceFail={priceFail} use={use} desktop={desktop} /></Suspense> : null),
    zoning: () => (
      <>
        {(permit || regExcluded) && (
          // DS12-B B4(D592) 토지거래허가구역 — 공식 원문에서 확인한 개조식(빨간 테두리 없음, "규칙 화면" 문장 없음)
          <section className="v2d-sec v2d-more">
            <PermitBox cxId={cxId} today={today} extra={regExcluded ? reasonText('REG') : undefined} unverified={permitRuleUnverified(target)} />
          </section>
        )}
        <ZoningBox pnu={row?.pnu_list[0] ?? null} desktop={desktop} />
      </>
    ),
    redev: () => {
      const v = redevView(facts);
      return v && <RedevBox view={v} desktop={desktop} />;
    },
    edu: () => box('edu'),
    life: () => box('life'),
    transit: () => box('transit'),
    info: () => box('info'),
    official: () => box('official'),
    brokers: () => row?.center && <BrokersBox row={row} desktop={desktop} />,
    where: () =>
      row?.center && (
        <BoxFrame title={D.where.title} source={null} desktop={desktop} straight={false} testId="v2d-where">
          <Disclosure label={D.where.open} testId="v2d-where-open" loading={D.where.loading}>
            {() => <WhereBody urlId={row.url_id} name={name} center={row.center!} color={color} />}
          </Disclosure>
        </BoxFrame>
      ),
    layers: () => layers && onLayer && <LayerBox layers={layers} onLayer={onLayer} desktop={desktop} />,
    check: () => (
      <section className="v2d-sec v2d-more">
        <div data-testid="v2d-check">
          <MoreRow status="ok" title={D.checkTitle} bullets={D.checkBullets} />
        </div>
      </section>
    ),
    ai: () => <AskAi name={name} cxId={cxId} purpose={purpose} conds={askConds} />,
  };
  // 감싸는 요소 없이(DOM 구조가 DS5-4와 같게 — 박스 간격 CSS 그대로)
  // DS12-B B3(D591) 상세는 "내 조건과 비교" 줄마다 그 주제 구역만 그림(parts) — 순서는 DETAIL_LOWER 그대로
  return (
    <>
      {DETAIL_LOWER.filter((s) => !parts || parts.includes(s)).map((s) => (
        <Fragment key={s}>{sec[s]?.()}</Fragment>
      ))}
    </>
  );
}
