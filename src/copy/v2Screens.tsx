/**
 * DS2-2 copy:plain·copy:budget이 그려서 보는 새 디자인 화면 목록. 화면의 ui.v2를 켤 때(DS3~) 그 화면을 여기에 더한다
 * (tests/copy가 FEATURES.uiV2가 true인 주소마다 항목이 있는지 확인). render는 폭(모바일 402·데스크톱 1440)마다 그 폭의 화면을 그린다(DS3 — D401).
 * 상태가 여럿인 화면(질문 일곱 개·가져오기 결과 등)은 대표 상태마다 한 항목.
 */
import type { ReactElement } from 'react';
import type { Viewport } from './check';
import { CopyPassSample } from './CopySamples';
import { HomeV2View } from '../app/v2/HomeV2';
import { LoginV2Body } from '../app/v2/LoginV2';
import { QuestionsV2View } from '../app/v2/QuestionsV2';
import { ImportV2View } from '../app/v2/ImportV2';
import { ProfileV2View } from '../app/v2/ProfileV2';
import { StartPopupView } from '../app/v2/StartPopup';
import { plainLogin } from './plainLogin';
import { ListV2View, type ListV2ViewProps } from '../app/v2/list/ListV2';
import { FIXTURE_CART, FIXTURE_DETAIL_FIELDS, FIXTURE_EXCLUDED, FIXTURE_FAVORITES, FIXTURE_FIELDS, FIXTURE_ITEMS, FIXTURE_RELAX, FIXTURE_ROWS, FIXTURE_TODAY } from '../app/v2/list/listFixture';
import ListDetail from '../app/v2/list/ListDetail';
import CartSheetV2 from '../app/v2/list/CartSheetV2';
import { resolveDetail } from '../app/v2/list/detailModel';
import { WatchV2View } from '../app/v2/watch/WatchV2';
import { CheckNewV2View } from '../app/v2/req/CheckNewV2';
import { PayV2View } from '../app/v2/req/PayV2';
import { MeV2View } from '../app/v2/req/MeV2';
import { RequestV2View } from '../app/v2/req/RequestV2';
import { ReportV2View } from '../app/v2/req/ReportV2';
import { ME_FIXTURE, REPORT_FIXTURE, REQ_FIXTURE, REQ_ITEMS } from '../app/v2/req/reqFixture';
import { plainCheck } from './plainCheck';
import ReportListPage from '../app/report/ReportListPage';
import AppNotFound from '../app/shell/AppNotFound';

/** DS4 리스트 화면(가상 자료 — 지도 없이 목록·카드만) */
const listView = (vp: Viewport, o: Partial<ListV2ViewProps> = {}) => (
  <div data-ui="v2">
    <ListV2View items={FIXTURE_ITEMS} excluded={FIXTURE_EXCLUDED} relax={FIXTURE_RELAX} rows={FIXTURE_ROWS} today={FIXTURE_TODAY} fields={FIXTURE_FIELDS} money={null} data={null} viewport={vp} noMap {...o} />
  </div>
);

const noop = () => {};

/** DS6 상세(가상 자료 — 상세 부품만 그림) */
const detailView = (vp: Viewport, urlId: string) => {
  const t = resolveDetail(urlId, FIXTURE_ITEMS, FIXTURE_EXCLUDED, FIXTURE_ROWS)!;
  return (
    <div data-ui="v2">
      <ListDetail target={t} fields={FIXTURE_DETAIL_FIELDS} today={FIXTURE_TODAY} desktop={vp === 'desktop'} checked={false} cartFull={false} onCart={noop} faved={false} onFav={noop} onClose={noop} />
    </div>
  );
};
const cartView = (vp: Viewport, n: number) => (
  <div data-ui="v2">
    <CartSheetV2 cart={FIXTURE_CART.slice(0, n)} items={FIXTURE_ITEMS} excluded={FIXTURE_EXCLUDED} desktop={vp === 'desktop'} removed={null} onRemove={noop} onUndo={noop} onDetail={noop} onClose={noop} />
  </div>
);

export interface V2Screen {
  id: string;
  /** FEATURES.uiV2의 주소 키(또는 /dev/ui) */
  route: string;
  render: (vp: Viewport) => ReactElement;
}

export const V2_SCREENS: readonly V2Screen[] = [
  { id: 'dev-ui-sample', route: '/dev/ui', render: () => <CopyPassSample /> },
  { id: 'home', route: '/', render: (vp) => <div data-ui="v2"><HomeV2View viewport={vp} /></div> },
  { id: 'login', route: '/login', render: (vp) => <div data-ui="v2"><LoginV2Body status="signed_out" busy={false} left={0} msg={null} email="" onEmail={noop} onKakao={noop} onSend={noop} viewport={vp} /></div> },
  {
    id: 'login-error',
    route: '/login',
    render: (vp) => <div data-ui="v2"><LoginV2Body status="none" busy={false} left={42} msg={{ kind: 'err', text: plainLogin.otpError.RATE_LIMIT, code: 'RATE_LIMIT' }} email="" onEmail={noop} onKakao={noop} onSend={noop} viewport={vp} /></div>,
  },
  // 가져오기: 붙여 넣기 · 바로 연결 · 결과(모바일은 결과 화면, 데스크톱은 두 열)
  { id: 'import-paste', route: '/import', render: (vp) => <div data-ui="v2"><ImportV2View viewport={vp} /></div> },
  { id: 'import-connect', route: '/import#connect', render: (vp) => <div data-ui="v2"><ImportV2View viewport={vp} /></div> },
  { id: 'import-understood', route: '/import?view=understood#paste', render: (vp) => <div data-ui="v2"><ImportV2View viewport={vp} initialView="understood" /></div> },
  // 직접 고르기: 목록 · 줄 펼침(평수 · 꼭 필요한 것 — 칩이 가장 많은 줄)
  { id: 'profile', route: '/profile', render: (vp) => <div data-ui="v2"><ProfileV2View viewport={vp} /></div> },
  { id: 'profile-open-area', route: '/profile?open=area_m2', render: (vp) => <div data-ui="v2"><ProfileV2View viewport={vp} initialOpen="area_m2" /></div> },
  { id: 'profile-open-must', route: '/profile?open=must', render: (vp) => <div data-ui="v2"><ProfileV2View viewport={vp} initialOpen="must" /></div> },
  { id: 'profile-open-commute', route: '/profile?open=commute', render: (vp) => <div data-ui="v2"><ProfileV2View viewport={vp} initialOpen="commute" /></div> },
  // DS12-A(D588) 시작 팝업: 조건 없음(목적 → 조건 넣기) · 7일 넘게 지나 다시 옴(조건 3줄)
  { id: 'start-popup', route: '/', render: () => <div data-ui="v2"><StartPopupView kind="start" fields={{}} onClose={noop} /></div> },
  { id: 'start-popup-confirm', route: '/list', render: () => <div data-ui="v2"><StartPopupView kind="confirm" fields={FIXTURE_FIELDS} onClose={noop} /></div> },
  // 질문 일곱 개 모두(답 칩·도움말 더보기·내 조건 패널 — 데스크톱)
  ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: `start-q${n}`, route: '/start', render: (vp: Viewport) => <div data-ui="v2"><QuestionsV2View viewport={vp} initialStep={n} /></div> })),
  // DS4 리스트: 처음(모바일 반 시트) · 전체 시트 · 단지 선택(일부만 맞음 — 더보기 둘) · 안 맞는 단지 · 0곳 완화 제안 · 레이어 시트
  { id: 'list', route: '/list', render: (vp) => listView(vp) },
  { id: 'list-full', route: '/list', render: (vp) => listView(vp, { initialSnap: 'full' }) },
  { id: 'list-selected', route: '/list?c=fx-3', render: (vp) => listView(vp) },
  { id: 'list-excluded', route: '/list?view=excluded', render: (vp) => listView(vp) },
  { id: 'list-relax', route: '/list', render: (vp) => listView(vp, { items: [] }) },
  { id: 'list-layers', route: '/list', render: (vp) => listView(vp, { initialLayerSheet: true }) },
  // DS6 P1: "모두 맞아요" 0곳(일부만 맞는 단지만) — 안내 한 줄 + 가장 많이 막는 조건 칩
  { id: 'list-noall', route: '/list', render: (vp) => listView(vp, { items: FIXTURE_ITEMS.filter((x) => x.unmetCount > 0 || x.priceGroup === 'unknown_only') }) },
  // DS6-1 상세: 모두 맞음 · 일부 맞음 · 가격 모름 · 빠진 단지(허가)
  ...(['fx-1', 'fx-3', 'fx-4', 'fx-x3'] as const).map((u) => ({ id: `list-detail-${u}`, route: '/list?c=fx&d=1', render: (vp: Viewport) => detailView(vp, u) })),
  // DS6-2 담기 시트: 빈 · 1곳 · 5곳(하나는 지금 조건에서 빠진 단지)
  ...([0, 1, 5] as const).map((n) => ({ id: `list-cart-${n}`, route: '/list', render: (vp: Viewport) => cartView(vp, n) })),
  // DS6-3 찜: 빈 · 2곳(+ 자료에서 사라진 1곳)
  { id: 'watch-empty', route: '/watch', render: () => <div data-ui="v2"><WatchV2View favorites={[]} rows={FIXTURE_ROWS} items={FIXTURE_ITEMS} excluded={FIXTURE_EXCLUDED} today={FIXTURE_TODAY} judged /></div> },
  { id: 'watch-2', route: '/watch', render: () => <div data-ui="v2"><WatchV2View favorites={FIXTURE_FAVORITES} rows={FIXTURE_ROWS} items={FIXTURE_ITEMS} excluded={FIXTURE_EXCLUDED} today={FIXTURE_TODAY} judged /></div> },
  // DS7 확인 요청 3단계 · 빈 · 결제 4상태 · 내 결과 빈·2건 · 요청 상세 접수·결과 · 보고서 · 볼 수 없는 요청
  ...([1, 2, 3] as const).map((step) => ({ id: `req-step-${step}`, route: '/check/new', render: () => <div data-ui="v2"><CheckNewV2View {...REQ_FIXTURE} step={step} /></div> })),
  { id: 'req-empty', route: '/check/new', render: () => <div data-ui="v2"><CheckNewV2View {...REQ_FIXTURE} cx={[]} /></div> },
  ...(['ready', 'busy', 'done', 'fail'] as const).map((state) => ({
    id: `pay-${state}`,
    route: '/pay/',
    render: () => <div data-ui="v2"><PayV2View state={state} amount={4900} count={null} reason={state === 'fail' ? plainCheck.pay.reason.PAY_PROCESS_CANCELED! : null} requestId="rv-req" toss={false} onPay={noop} onRetry={noop} /></div>,
  })),
  { id: 'me-empty', route: '/me', render: () => <div data-ui="v2"><MeV2View session="signed_in" via="kakao" rows={[]} tester operator={false} onLogout={noop} /></div> },
  { id: 'me-2', route: '/me', render: () => <div data-ui="v2"><MeV2View session="signed_in" via="kakao" rows={ME_FIXTURE} tester operator={false} onLogout={noop} /></div> },
  ...(['submitted', 'done'] as const).map((status) => ({
    id: `me-request-${status}`,
    route: '/me/requests/',
    render: () => <div data-ui="v2"><RequestV2View id="rv-req" status={status} created_at="2026-12-02T05:00:00.000Z" asked={['listing_exists', 'asking_price']} items={REQ_ITEMS(status)} /></div>,
  })),
  { id: 'report', route: '/report/', render: () => <div data-ui="v2"><ReportV2View request={REPORT_FIXTURE} /></div> },
  // DS8 E: 셸 안 남은 자리 화면(확인 결과 목록 자리 · 없는 주소)도 글 검사에 넣는다
  { id: 'report-list', route: '/report', render: () => <div data-ui="v2"><ReportListPage /></div> },
  { id: 'not-found', route: '*', render: () => <div data-ui="v2"><AppNotFound /></div> },
];
