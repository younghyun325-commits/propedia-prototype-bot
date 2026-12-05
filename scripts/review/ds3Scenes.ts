/**
 * DS3 화면 검사 장면 표(순수). `REVIEW_ONLY=ds3-home|ds3-login|ds3-start|ds3-import|ds3-profile npm run review:screens`(npm run build:review 뒤).
 * 장면마다 402(모바일 흉내)·1440: 준비 표시 · 가로 넘침 · 글 검사(copy:plain·copy:budget을 브라우저 렌더로) · 기대 주소 · 기대 요소 · 전체 높이 캡처 docs/screens/ds3/<장면>-<폭>.png.
 * preset = 저장 상태(null이면 빈 저장 — 첫 방문), actions = 준비 뒤 실행할 브라우저 JS(누르기·글 넣기), expect = actions 뒤 있어야 할 요소.
 */
import { HERO_SENTENCES } from '../../src/content/heroCopy';

export type Ds3Mode ='ds3-home' | 'ds3-login' | 'ds3-start' | 'ds3-import' | 'ds3-profile' | 'ds4-list' | 'ds6-detail' | 'ds7-request' | 'ds5-1' | 'ds5-2' | 'ds5-3' | 'ds5-4' | 'ds5-5' | 'ds10-s1' | 'ds10-s2' | 'ds10-s5' | 'ds10-s6' | 'ds10-s6fix' | 'ds10-s10' | 'ds10-s11' | 'ds10-s7' | 'ds10-s8' | 'ds10-s9' | 'ds10-s12' | 'ds10-s13' | 'ds12-a' | 'ds12-b' | 'ds12-c0' | 'ds12-c1' | 'ds12-c' | 'ds13' | 'ds13-f' | 'ds14-a' | 'ds14-b' | 'ds14-c' | 'ds15';
export interface Ds3Scene {
  name: string;
  path: string;
  preset: string | null;
  /** DS7: 검사 전용 가짜 로그인(테스터 — src/features/auth/devSession) · 요청 0건/2건 · 결제 확인 답 늦추기 */
  review?: { fixture?: 'empty' | 'two'; slowPay?: boolean };
  /** DS6: 담은 단지(단지 url_id — 단지 마스터에서 이름·평형) */
  cart?: readonly string[];
  /** DS6: 찜한 단지(단지 url_id) */
  favorites?: readonly string[];
  /** DS5-2: 프리셋에서 뺄 조건 칸(예: cash_band — 가진 돈을 넣지 않은 상태) */
  dropFields?: readonly string[];
  /** DS5-1: /api/parcel-at을 검사용 성공 응답으로(영현 님 예시 구역 13개 — 브이월드에 닿지 않음) */
  parcel?: 'ok';
  /** DS5-3: 단지 사실 파일을 검사용으로 바꿈 — life-partial = 생활 줄 셋(대형마트·종합병원·공원)만 값 없음(실제 자료에는 없는 상태) */
  facts?: 'life-partial' | 'redev-unknown';
  ready: string;
  actions?: string;
  expect?: string;
  /** 열고 난 뒤 주소(pathname)가 이것이어야 함 */
  expectPath?: string;
  /** 글 검사를 하지 않음(갈림만 보는 장면 — 캡처도 안 함) */
  noCopy?: boolean;
  /** 캡처하지 않음(앞 장면과 같은 그림) */
  noShot?: boolean;
  /** DS12-A(D588) 시작 팝업을 띄우는 장면 — 그 밖 장면은 실행기가 "이 탭에서 닫음"을 넣어 팝업이 가리지 않게 함. confirm = 지난 방문 8일 전 */
  startPopup?: 'start' | 'confirm';
}
export const DS3_WIDTHS = [402, 1440] as const;

/** DS5-3 검사용 사실 파일: 생활 줄 셋을 값 없음(unknown)으로 — 박스가 "일부만 있음"일 때 '확인 불가 ?'를 캡처하려고(앱 자료는 그대로) */
export const LIFE_PARTIAL_IDS = ['life.mart.nearest', 'life.hospital.general_nearest', 'life.park.nearest'] as const;
export function lifePartialFacts(json: string): string {
  const f = JSON.parse(json) as { facts: { id: string; value: unknown; status: string }[] };
  for (const x of f.facts) if ((LIFE_PARTIAL_IDS as readonly string[]).includes(x.id)) Object.assign(x, { value: null, status: 'unknown' });
  return JSON.stringify(f);
}

/** DS5-4 검사용 사실 파일: 이 단지 사업의 단계를 모름으로(단계 확인 불가 — 실제 강남구 자료에는 0곳) */
export function redevUnknownFacts(json: string): string {
  const f = JSON.parse(json) as { facts: { id: string; value: Record<string, unknown> | null }[] };
  for (const x of f.facts) if (x.id === 'redev.self' && x.value) Object.assign(x.value, { stage_code: null, stage: null, bar: null, date: null });
  return JSON.stringify(f);
}
/** 장면 옵션 facts → 사실 파일 바꾸기(없으면 그대로) */
export function fakeFacts(mode: Ds3Scene['facts'] | undefined, json: string): string {
  return mode === 'life-partial' ? lifePartialFacts(json) : mode === 'redev-unknown' ? redevUnknownFacts(json) : json;
}

/** React 입력칸에 글 넣기(값 setter + input 이벤트) */
export const setTextJs = (sel: string, text: string) =>
  `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; const set = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set; set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`;
/** DS12-B(D591) el이 상세 비교 줄의 접힌 안(hidden + 그 id를 가리키는 aria-controls 단추)이면 사람처럼 그 줄을 먼저 편다 */
const OPEN_ROWS = `for (let h = el.closest('[hidden][id]'); h; h = h.parentElement && h.parentElement.closest('[hidden][id]')) { const b = document.querySelector('[aria-controls="' + h.id + '"][aria-expanded="false"]'); if (b) b.click(); else break; }`;
// DS10 S11(D540) 누를 것이 접힌 <details> 안이면 사람처럼 그 접힘을 먼저 편다(가격 더 보기 안 가격 흐름 등)
export const clickJs = (sel: string) =>
  `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; ${OPEN_ROWS} for (let d = el.parentElement && el.parentElement.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) if (!d.open && !el.closest('summary')) d.open = true; el.click(); return true; })()`;

/** 가져오기 결과 장면용 AI 답(가져오기 질문 data-src/import-prompt.md 형식 — 들어갈 때·지금 집은 비움, 가상 값) */
export const IMPORT_SAMPLE = ['```propedia-profile', 'use: live', 'cash_eok: 4-5', 'loan: yes', 'income_eok: 1-1.2', 'workplace: 강남역', 'max_commute_min: 40', 'household: couple_kids', 'kids: 1', '```'].join('\n');

/** DS4 지도 준비(지도 그림 + 핀 자료) — WebGL이 없으면 지도 자리(list-map-none)도 준비로 본다 */
/** DS10 S5 레이어 패널 열기: 데스크톱은 접힌 상자 펼침, 좁은 창은 ≡ 시트 */
const OPEN_LAYERS = `(() => { const d = document.querySelector('[data-testid="v2l-layerbox-toggle"]'); if (d) { if (d.getAttribute('aria-expanded') !== 'true') d.click(); return true; } const b = document.querySelector('[data-testid="v2l-layers-open"]'); if (!b) return false; b.click(); return true; })()`;
const LIST_READY = '[data-testid="list-map"][data-map-ready="1"], [data-testid="list-map-none"], [data-testid="list-map-failed"]';

/** DS6 담기·찜 장면 단지(단지 마스터 url_id — 이름·평형만 쓰므로 리스트 결과와 무관) */
const DS6_ALL = 'aptseq-11680-4730';
const DS6_SOME = 'aptseq-11680-664';
const DS6_CART5 = [DS6_ALL, DS6_SOME, 'kapt-A10023547', 'OF-1168010100-91ec972e', 'OF-1168010100-ba83d91c'];
/**
 * DS6 상세 장면: 브라우저가 그린 목록에서 고른다(앱은 평수·집 종류를 옛 조건 칸에서도 읽어 스크립트 프리셋 결과와 다를 수 있음 — 고정 id를 쓰지 않음).
 * 카드를 못 찾으면 "더 보기"를 눌러 가며 찾고, 고른 뒤 "자세히 보기".
 */
/** DS12-B(D589) 목록 묶음의 다음 페이지 단추(옛 "더 보기" 대신) — 펼친 묶음 중 넘길 수 있는 첫 묶음 */
const NEXT_PAGE_JS = `document.querySelector('[data-testid="v2l-good-pager-next"]:not([disabled]), [data-testid="v2l-over-pager-next"]:not([disabled]), [data-testid="v2l-unknown-pager-next"]:not([disabled])')`;
const OPEN_GROUPS_JS = `for (const t of document.querySelectorAll('[data-testid="v2l-good-toggle"][aria-expanded="false"], [data-testid="v2l-unknown-toggle"][aria-expanded="false"], [data-testid="v2l-over-toggle"][aria-expanded="false"]')) t.click();`;
/**
 * DS14-A(D617)·B(D631): 데스크톱은 단지를 누르면 사이드바가 바로 열리고, 최근 거래가 없는 단지는 공시가격 탭이 먼저 —
 * 상세 장면은 사이드바가 뜨면 요약 탭을 누름(없으면 그대로)
 */
const SUM_TAB_JS = `for (let j = 0; j < 20; j++) { const t = document.querySelector('[data-testid="v2s-tab-sum"]'); if (t) { if (t.getAttribute('aria-selected') !== 'true') t.click(); break; } await new Promise((r) => setTimeout(r, 150)); }`;
const openDetailOf = (cardSel: string) =>
  // DS10 S2: 가격 모름·예산 넘음 단지는 접힌 묶음 안 — 찾는 카드가 없으면 묶음을 먼저 펼친다(DS12-B: 5개씩 페이지를 넘김)
  `(async () => { if (!document.querySelector(${JSON.stringify(cardSel)})) { ${OPEN_GROUPS_JS} await new Promise((r) => setTimeout(r, 300)); } for (let i = 0; i < 200; i++) { const c = document.querySelector(${JSON.stringify(`${cardSel} [role="button"]`)}); if (c) { c.click(); await new Promise((r) => setTimeout(r, 300)); const d = document.querySelector('[data-testid="v2l-detail"]'); if (d) d.click(); ${SUM_TAB_JS} return !!d || !!document.querySelector('[data-testid="v2-sidebar"]'); } const m = ${NEXT_PAGE_JS}; if (!m) return false; m.click(); await new Promise((r) => setTimeout(r, 120)); } return false; })()`;
/** DS6 누름 칸 44px 검사 대상(새로 만든 상세·담기 시트·찜·P1 칩) */
const DS6_TOUCH = '.v2d button, .v2d a, .v2c button, .v2c a, .v2w button, .v2w a, [data-testid="v2l-blocker"]';
/** DS7 누름 칸 44px 검사 대상(요청·결제·내 결과·요청 상세·보고서) */
const DS7_TOUCH = '.v2r button, .v2r a, .v2r input[type="text"], .v2r summary, .v2r .v2r-check';
/** DS5-1 누름 칸 44px 검사 대상(정렬·묶음·검색·동 머리·덜 맞는 구역·상세 박스·구역·토글) */
const DS51_TOUCH =
  '.v2l-tools button, .v2l-tools select, .v2l-search input, [data-testid="v2l-search-row"], .v2l-dong button, [data-testid="v2l-less-toggle"], .v2d button, .v2d a';
/**
 * DS5-1 지도 줌 장면: 화면 검사 빌드의 지도(__propediaListMap)를 맞는 단지 하나 위로 옮겨 그 줌으로 → 다 그린 뒤
 * DS9 R1: 줌 15 미만 = 초록·파랑 점(far-dot), 15 이상 = 같은 색 가격 글씨(band-lbl)가 보이고 단지 경계 레이어가 있으면 body에 표시.
 */
const zoomTo = (z: number) =>
  `(async () => { const m = window.__propediaListMap; if (!m) return false; const d = m.getSource('cx') && m.getSource('cx').serialize().data; const f = d && d.features && d.features.find((x) => x.properties && (x.properties.color === 'green' || x.properties.color === 'blue') && x.properties.band); const c = f && f.geometry && f.geometry.coordinates; m.jumpTo({ center: c || m.getCenter(), zoom: ${z} }); await new Promise((r) => { m.once('idle', r); setTimeout(r, 5000); }); const lay = ${z} < 13 ? 'dong-box' : ${z} < 15 ? 'far-dot' : 'band-lbl'; for (let i = 0; i < 6; i++) { const n = m.queryRenderedFeatures(undefined, { layers: [lay] }).length; if (n > 0 && m.getLayer('area-line')) { document.body.dataset.ds51Z = '${z}'; break; } await new Promise((r) => setTimeout(r, 700)); } return true; })()`;
/**
 * DS5-2 상세 장면 단지(단지 마스터 url_id — 사실 파일의 거래 수로 고름): 실거래 많음 = 은마(36개월 점 182건 · 전월세 있음),
 * 적음 = 아크로삼성(점 1건), 없음 = 래미안 레벤투스(점 0건), 전월세 없음 = 개포주공5단지, 현금으로 되는 값 = 강남역 서희스타힐스 오피스텔(최근 2억).
 */
const DS52 = { many: 'kapt-A13583507', few: 'kapt-A10020826', none: 'kapt-A10019854', norent: 'kapt-A13599402', cheap: 'OF-1168010100-f502c0f5' } as const;
const ds52Path = (id: string, type: 'apt' | 'officetel' = 'apt') => `/list?type=${type}&c=${id}&d=1`;
/** 사실 파일을 받은 뒤 생기는 "가격 흐름 보기"까지 기다림 */
const DS52_FLOW = '[data-testid="v2d-flow-more"]';
const DS52_TOUCH = '.v2d button, .v2d a, .v2pf button';
/**
 * DS5-3 장면 단지(단지 마스터 url_id): 1~3년 전 거래 = 개포럭키, 까닭 new = 래미안 레벤투스 · no_sale_3y = 삼성동 마에스트로 · no_data = 도곡한라비발디,
 * 생활 다 있음 = 은마, 생활 박스 없음(단지 점 없음) = 디아크리온강남.
 */
const DS53 = { old: 'kapt-A10020848', gapNew: 'kapt-A10019854', gapNoSale: 'kapt-A10023020', gapNoData: 'kapt-A10027319', life: 'kapt-A13583507', noLoc: 'kapt-A10023132' } as const;
const DS53_EUNMA = [127.065444, 37.49754] as const;
const DS53_TOUCH = '.v2d button, .v2d a, .v2l-layers button';
/** 캡처에 박스가 보이게 화면 가운데로 */
const scrollTo = (sel: string) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; ${OPEN_ROWS} el.scrollIntoView({ block: 'center' }); return true; })()`;
/** 목록에서 그 모양의 카드를 찾을 때까지 "덜 맞는 구역" 펼치기·"더 보기" → 화면 안으로 옮기고 body 표시 */
const revealCard = (sel: string, flag: string) =>
  `(async () => { for (let i = 0; i < 200; i++) { const c = document.querySelector(${JSON.stringify(sel)}); if (c) { c.scrollIntoView({ block: 'center' }); document.body.dataset[${JSON.stringify(flag)}] = '1'; return true; } const t = document.querySelector('[data-testid="v2l-good-toggle"][aria-expanded="false"], [data-testid="v2l-unknown-toggle"][aria-expanded="false"], [data-testid="v2l-over-toggle"][aria-expanded="false"]'); if (t) { t.click(); await new Promise((r) => setTimeout(r, 150)); continue; } const m = ${NEXT_PAGE_JS}; if (!m) return false; m.click(); await new Promise((r) => setTimeout(r, 120)); } return false; })()`;
/** 상세 "지도에 같이 보기"에서 생활 레이어 넷을 켜고 은마 위로 그 줌 → 그린 점 수를 body에(줌 15 이상 = 점 있음, 미만 = 0) */
const lifeLayersAt = (z: number) =>
  [
    ...['bus', 'mart', 'hospital', 'park'].map((id) => clickJs(`[data-testid="v2d-layer-${id}"][aria-pressed="false"]`)),
    `(async () => { const m = window.__propediaListMap; if (!m) return false; m.jumpTo({ center: [${DS53_EUNMA[0]}, ${DS53_EUNMA[1]}], zoom: ${z} }); for (let i = 0; i < 10; i++) { await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); const ids = ['pt-bus', 'pt-mart', 'pt-hospital', 'pt-park']; const vis = ids.every((l) => m.getLayer(l) && m.getLayoutProperty(l, 'visibility') === 'visible'); const n = m.queryRenderedFeatures(undefined, { layers: ids }).length; if (vis && (${z} >= 15 ? n > 0 : true)) { document.body.dataset.ds53Life = ${z} >= 15 ? (n > 0 ? 'shown' : 'none') : (n === 0 ? 'hidden' : 'shown'); return true; } } return false; })()`,
  ].join('\n;;\n');

/**
 * DS5-4 장면 단지(단지 마스터 url_id): 이 단지 사업 = 은마(재건축 · 건축 심의 · 구역 경계), 근처만 = 대림역삼아파트(1km 안 3곳),
 * 없음 = 삼성파크아파트(1km 안 0곳), 위치를 새로 채운 단지 = LH 수서2단지(연속지적도 필지 중심 — N2c 결과 안이라 고를 수 있음).
 */
/** DS12-A(D583·D584) 틀 재기 — 데스크톱: 상단바·패널·단추 상자 모서리(1px 이하)·겹침, 좁은 창: 위쪽 줄과 단추 상자 겹침. 결과 body[data-ds12a] */
const DS12A_FRAME = `(async () => {
  const m = window.__propediaListMap;
  if (m) await new Promise((r) => { m.once('idle', r); m.triggerRepaint(); setTimeout(r, 5000); });
  for (let i = 0; i < 10 && m && m.queryRenderedFeatures(undefined, { layers: ['far-dot'] }).length === 0; i++) await new Promise((r) => setTimeout(r, 500));
  const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; };
  const ov = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const mr = r('[data-testid="v2l-mapright"]');
  if (!mr) return false;
  const bad = [];
  if (innerWidth >= 1024) {
    const tb = r('.pb-topnav'); const p = r('[data-testid="v2l-panel"]'); const z = r('[data-testid="v2l-zoom"]');
    if (!tb || !p) return false;
    if (Math.abs(tb.left - p.left) > 1) bad.push('left ' + (tb.left - p.left).toFixed(1));
    if (Math.abs(mr.top - p.top) > 1) bad.push('top ' + (mr.top - p.top).toFixed(1));
    if (Math.abs(tb.right - mr.right) > 1) bad.push('right ' + (tb.right - mr.right).toFixed(1));
    if (ov(tb, mr)) bad.push('overlap');
    // 확대·축소 단추: 단추 상자 아래(상단바와 안 겹침) · 44px · 그 자리를 누르면 그 단추
    const zi = document.querySelector('[data-testid="v2l-zoom-in"]');
    if (!z || !zi) bad.push('zoom-missing');
    else {
      const zr = zi.getBoundingClientRect();
      if (ov(tb, z) || z.top < mr.top) bad.push('zoom-overlap');
      if (zr.width < 44 || zr.height < 44) bad.push('zoom-size ' + Math.round(zr.width) + 'x' + Math.round(zr.height));
      if (!zi.contains(document.elementFromPoint(zr.left + zr.width / 2, zr.top + zr.height / 2))) bad.push('zoom-covered');
    }
  } else {
    const t = r('.v2l-mtop__row');
    if (!t) return false;
    if (ov(t, mr)) bad.push('overlap');
  }
  document.body.setAttribute('data-ds12a', bad.length ? 'bad:' + bad.join(',') : 'ok');
  return true;
})()`;
/** DS12-A(D587) 아파트/오피스텔 두 칸 같은 너비(1px 이하)·묶음이 부모 폭만큼 늘지 않음. 결과 body[data-ds12a-seg] */
const DS12A_TOGGLE = `(async () => {
  await new Promise((r) => setTimeout(r, 300));
  const seg = document.querySelector('.pb-seg[data-n="2"]');
  if (!seg) return false;
  const [a, b] = [...seg.querySelectorAll('.pb-seg__item')].map((x) => x.getBoundingClientRect());
  const box = seg.parentElement.getBoundingClientRect();
  const ok = a && b && Math.abs(a.width - b.width) <= 1 && seg.getBoundingClientRect().width < box.width - 40 && a.height >= 44;
  document.body.setAttribute('data-ds12a-seg', ok ? 'ok' : 'bad');
  if (ok) seg.scrollIntoView({ block: 'center' });
  return true;
})()`;
/**
 * DS12-B(D589) 지도에서 2쪽 단지 누르기 — ① 2쪽 카드 id를 모으고 1쪽으로 돌아감 ② 지도 점(far-dot) 중 그 id를 눌린 것처럼
 * → 그 묶음이 2쪽으로 넘어가 그 카드가 고른 상태로 보이면 body[data-ds12b-map="ok"]
 */
const DS12B_MAPCLICK = `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const nx = document.querySelector('[data-testid="v2l-good-pager-next"]');
  if (!nx) return false;
  nx.click(); await wait(300);
  const ids = [...document.querySelectorAll('[data-testid="v2l-good"] [data-testid="v2l-card"]')].map((c) => c.getAttribute('data-cx'));
  document.querySelector('[data-testid="v2l-good-pager-p1"]').click(); await wait(300);
  const m = window.__propediaListMap;
  if (!m) return false;
  await new Promise((r) => { m.once('idle', r); setTimeout(r, 4000); });
  const data = m.getSource('cx') && m.getSource('cx').serialize().data;
  const feats = (data && data.features) || [];
  for (const id of ids) {
    const f = feats.find((x) => x.properties && x.properties.cx === id);
    if (!f) continue;
    const ll = { lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] };
    // 줌 16(동 상자 없음 — 그 단지 경계·가격 글씨 자리)
    m.jumpTo({ center: [ll.lng, ll.lat], zoom: 16 });
    await new Promise((r) => { m.once('idle', r); setTimeout(r, 3000); });
    m.fire('click', { point: m.project([ll.lng, ll.lat]), lngLat: ll, originalEvent: new MouseEvent('click') });
    await wait(800);
    const sel = new URLSearchParams(location.search).get('c');
    // 주소 c는 url_id(점 속성 url), 카드 data-cx는 cx_id
    if (sel !== f.properties.url) continue;
    // 좁은 창은 고른 단지 카드가 목록 대신 뜸(그 카드가 "강조") — 데스크톱은 목록이 그 쪽으로 넘어가 그 카드가 고른 상태
    if (innerWidth < 1024) {
      if (document.querySelector('[data-testid="v2l-selected-card"]')) { document.body.dataset.ds12bMap = 'ok'; return true; }
      continue;
    }
    const card = document.querySelector('[data-testid="v2l-card"][data-cx="' + id + '"][data-selected="1"]');
    const cur = document.querySelector('[data-testid="v2l-good-pager"] [aria-current="page"]');
    if (card && cur && cur.textContent.trim() !== '1') { card.scrollIntoView({ block: 'center' }); document.body.dataset.ds12bMap = 'ok'; return true; }
  }
  return false;
})()`;
/** DS12-B(D591) 상세 첫 화면에 따로 정보 박스가 보이지 않음(모두 접힌 줄 안) → body[data-ds12b-closed="ok"] */
const DS12B_CLOSED = `(() => { const d = document.querySelector('[data-testid="v2-detail"]'); if (!d) return false; const vis = [...d.querySelectorAll('[data-testid^="v2d-box-"], [data-testid="v2d-zoning"], [data-testid="v2d-brokers"], [data-testid="v2d-where"]')].filter((b) => b.getClientRects().length > 0); document.body.dataset.ds12bClosed = vis.length ? 'bad:' + vis.length : 'ok'; return true; })()`;
const DS54 = { self: 'kapt-A13583507', near: 'kapt-A10021281', none: 'kapt-A10021856', filled: 'kapt-A10022652' } as const;
const DS54_TOUCH = '.v2d button, .v2d a, .v2l-layers button, .v2l-redev-card a, .v2l-redev-card button';
/** 상세 "지도에 같이 보기"에서 개발 계획을 켜고 은마 구역 위로 그 줌 → 그린 구역·점 수를 body에(줌 15면 단계 이름 라벨도) */
const redevLayerAt = (z: number) =>
  [
    clickJs('[data-testid="v2d-layer-redev"][aria-pressed="false"]'),
    `(async () => { const m = window.__propediaListMap; if (!m) return false; m.jumpTo({ center: [${DS53_EUNMA[0]}, ${DS53_EUNMA[1]}], zoom: ${z} }); for (let i = 0; i < 12; i++) { await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); const vis = m.getLayer('redev-fill') && m.getLayoutProperty('redev-fill', 'visibility') === 'visible'; const n = m.queryRenderedFeatures(undefined, { layers: ['redev-fill', 'redev-pt'] }).length; const lbl = m.queryRenderedFeatures(undefined, { layers: ['redev-lbl'] }).length; if (vis && n > 0 && (${z} < 14 || lbl > 0)) { document.body.dataset.ds54Redev = ${z} < 14 ? 'shown' : 'labeled'; return true; } } return false; })()`,
  ].join('\n;;\n');
/** 개발 계획을 켠 뒤 은마 구역 안(꼭짓점 쪽 — 단지 핀을 피함)을 누른 것처럼 → 구역 카드 */
const redevZoneClick = [
  clickJs('[data-testid="v2d-layer-redev"][aria-pressed="false"]'),
  `(async () => { const m = window.__propediaListMap; if (!m) return false; m.jumpTo({ center: [${DS53_EUNMA[0]}, ${DS53_EUNMA[1]}], zoom: 15 }); for (let i = 0; i < 12; i++) { await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); const d = m.getSource('redev') && m.getSource('redev').serialize().data; const f = d && d.features && d.features.find((x) => x.properties && x.properties.name === '은마아파트'); if (!f) continue; const ring = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates[0][0] : f.geometry.coordinates[0]; const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length; const cy = ring.reduce((s, p) => s + p[1], 0) / ring.length; const v = ring[0]; const ll = { lng: v[0] + (cx - v[0]) * 0.2, lat: v[1] + (cy - v[1]) * 0.2 }; m.jumpTo({ center: [ll.lng, ll.lat] }); const w = m.getContainer().clientWidth; if (w >= 900) m.panBy([-Math.round(w * 0.22), 0], { duration: 0 }); await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); m.fire('click', { point: m.project([ll.lng, ll.lat]), lngLat: ll, originalEvent: new MouseEvent('click') }); await new Promise((r) => setTimeout(r, 300)); if (document.querySelector('[data-testid="v2l-redev-card"]')) return true; } return false; })()`,
].join('\n;;\n');
/** DS10 S7 3D를 켠 뒤 은마 쪽 줌 z(기울기 유지)로 옮기고, 입체 건물이 그려지면 그린 수를 body에(3D 묶음은 누를 때 받음) */
const bld3At = (z: number, legend = false) =>
  `(async () => { const b = document.querySelector('[data-testid="v2l-view-3d"]'); if (!b) return false; if (b.getAttribute('aria-checked') !== 'true') b.click(); await new Promise((r) => setTimeout(r, 900)); const m = window.__propediaListMap; if (!m) return false; m.jumpTo({ center: [${DS53_EUNMA[0]}, ${DS53_EUNMA[1]}], zoom: ${z}, pitch: 60, bearing: -20 }); for (let i = 0; i < 20; i++) { await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); const n = m.getLayer('bld3-cx') ? m.queryRenderedFeatures(undefined, { layers: ['bld3-cx', 'bld3-ctx', 'bld3-sel', 'bld3-flat'] }).length : 0; if (n > 0) { document.body.dataset.ds10Bld3 = String(n); ${legend ? "const d = document.querySelector('[data-testid=\"v2l-fitlg\"]'); if (d && !d.open) d.querySelector('summary').click();" : ''} return true; } } return false; })()`;
/** DS10 S8 미래 모습을 켠 뒤(3d면 3D도) 은마 쪽 줌 z로 옮기고, 미래 도형이 그려지면 수를 body에 */
// 화면 검사 빌드는 가상 예시 모드라, 실제 미래 사업(은마)을 읽게 검사 키를 먼저 넣는다(미래 묶음은 누를 때 처음 읽음)
const futureAt = (z: number, is3d: boolean) =>
  `(async () => { localStorage.setItem('propedia-review-real-future', '1'); ${is3d ? "const v = document.querySelector('[data-testid=\"v2l-view-3d\"]'); if (v && v.getAttribute('aria-checked') !== 'true') v.click();" : ''} const b = document.querySelector('[data-testid="v2l-futureview-future"]'); if (!b) return false; if (b.getAttribute('aria-checked') !== 'true') b.click(); await new Promise((r) => setTimeout(r, 900)); const m = window.__propediaListMap; if (!m) return false; m.jumpTo({ center: [${DS53_EUNMA[0]}, ${DS53_EUNMA[1]}], zoom: ${z}${is3d ? ', pitch: 60, bearing: -20' : ''} }); for (let i = 0; i < 20; i++) { await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); const n = m.getLayer('fut-fill') ? m.queryRenderedFeatures(undefined, { layers: ['fut-fill'] }).length : 0; if (n > 0) { document.body.dataset.ds10Fut = String(n); return true; } } return false; })()`;
/** DS10 S12 레이어 패널을 열고 새 레이어 3개를 켠 뒤 은마 줌 16 → 통학구역·중개사무소·고시 필지 층이 보이면 표시 */
const S12_LAYERS = `(async () => { const t = document.querySelector('[data-testid="v2l-layerbox-toggle"][aria-expanded="false"]') || document.querySelector('[data-testid="v2l-layers-open"]'); if (t) t.click(); for (let i = 0; i < 20 && !document.querySelector('[data-testid="v2l-layer-schoolZone"]'); i++) await new Promise((r) => setTimeout(r, 150)); for (const id of ['schoolZone', 'brokers', 'gosiParcel']) { const b = document.querySelector('[data-testid="v2l-layer-' + id + '"][aria-pressed="false"]'); if (b) b.click(); } const m = window.__propediaListMap; if (!m) return false; m.jumpTo({ center: [${DS53_EUNMA[0]}, ${DS53_EUNMA[1]}], zoom: 16 }); for (let i = 0; i < 20; i++) { await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); const on = ['x-schoolzone', 'x-brokers', 'x-parcel'].every((id) => m.getLayer(id) && m.getLayoutProperty(id, 'visibility') === 'visible'); if (on && document.querySelector('[data-testid="v2l-layer-extras"]')) { document.body.dataset.ds12Layers = '1'; return true; } } return false; })()`;
/** DS12-C C1 요소가 생길 때까지 기다렸다 누름(접힌 줄 안이면 먼저 폄) */
const waitClickJs = (sel: string) =>
  `(async () => { for (let i = 0; i < 40 && !document.querySelector(${JSON.stringify(sel)}); i++) await new Promise((r) => setTimeout(r, 150)); const ok = ${clickJs(sel)}; await new Promise((r) => setTimeout(r, 600)); return ok; })()`;
/** DS12-C C1 목록 "개발 계획" 보기에서 이름에 그 글이 든 정비사업을 찾아(페이지를 넘기며) 누름 → 패널이 뜰 때까지 */
const planOpenByName = (name: string) =>
  `(async () => { for (let i = 0; i < 12; i++) { const b = [...document.querySelectorAll('[data-testid="v2l-plan-open"]')].find((x) => x.textContent.includes(${JSON.stringify(name)})); if (b) { b.click(); for (let j = 0; j < 40 && !document.querySelector('[data-testid="v2pp-kind"], [data-testid="v2pp-missing"]'); j++) await new Promise((r) => setTimeout(r, 150)); await new Promise((r) => setTimeout(r, 900)); return true; } const n = document.querySelector('[data-testid="v2l-plan-pager-next"]:not([disabled])'); if (!n) return false; n.click(); await new Promise((r) => setTimeout(r, 200)); } return false; })()`;
/** DS12-C C1 개발 계획 레이어를 켜고 은마 구역 가운데를 줌 15에서 누른 것처럼 → 개발 계획 패널 */
const C1_MAP_CLICK = `(async () => { const t = document.querySelector('[data-testid="v2l-layerbox-toggle"][aria-expanded="false"]') || document.querySelector('[data-testid="v2l-layers-open"]'); if (t) t.click(); for (let i = 0; i < 20 && !document.querySelector('[data-testid="v2l-layer-redev"]'); i++) await new Promise((r) => setTimeout(r, 150)); const b = document.querySelector('[data-testid="v2l-layer-redev"][aria-pressed="false"]'); if (b) b.click(); const c = document.querySelector('[data-testid="v2l-layer-close"]') || document.querySelector('[data-testid="v2l-layerbox-toggle"][aria-expanded="true"]'); if (c) c.click(); await new Promise((r) => setTimeout(r, 400)); const m = window.__propediaListMap; if (!m) return false; const ll = { lng: 127.0654, lat: 37.4974 }; m.jumpTo({ center: [ll.lng, ll.lat], zoom: 15 }); for (let i = 0; i < 20; i++) { await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); if (!m.getLayer('redev-fill')) continue; /* 구역 안이면서 단지 가격 글씨·점이 없는 자리(사람이 구역 빈 곳을 누른 것처럼) */ const c0 = m.project([ll.lng, ll.lat]); let p = null; for (let dx = -160; dx <= 160 && !p; dx += 20) for (let dy = -160; dy <= 160 && !p; dy += 20) { const q = { x: c0.x + dx, y: c0.y + dy }; if (m.queryRenderedFeatures([q.x, q.y], { layers: ['redev-fill'] }).length && !m.queryRenderedFeatures([[q.x - 6, q.y - 6], [q.x + 6, q.y + 6]], { layers: ['band-sel', 'band-lbl', 'far-dot', 'dong-box', 'gosi-lbl'].filter((l) => m.getLayer(l)) }).length) p = q; } if (!p) continue; const at = m.unproject([p.x, p.y]); m.fire('click', { point: m.project(at), lngLat: at, originalEvent: new MouseEvent('click') }); for (let j = 0; j < 40 && !document.querySelector('[data-testid="v2pp-kind"]'); j++) await new Promise((r) => setTimeout(r, 150)); await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); return true; } return false; })()`;
/**
 * DS12-C C2·C3(D599~D601) 지도를 대치동 근처 그 줌으로 → 그린 층을 세어 body에(dsz = 줌 · boxes · dots · midLbl · midBad(빨강·회색 글씨) · nearLbl · midMinPx)
 * midMinPx = 중간 줌 글씨 icon-size × 12px(최소 글씨 크기 검사).
 */
const C_ZOOM_PROBE = (z: number) =>
  `(async () => { const m = window.__propediaListMap; if (!m) return false; m.jumpTo({ center: [127.0590, 37.4960], zoom: ${z} }); for (let i = 0; i < 12; i++) { await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); const q = (l) => (m.getLayer(l) ? m.queryRenderedFeatures(undefined, { layers: [l] }) : []); const boxes = q('dong-box').length, dots = q('far-dot').length, mid = q('band-lbl-mid'), near = q('band-lbl').length; if (${z} < 13 ? boxes > 0 : ${z} < 15 ? mid.length > 0 : near > 0) { const sz = m.getLayer('band-lbl-mid') ? m.getLayoutProperty('band-lbl-mid', 'icon-size') : null; const px = Array.isArray(sz) ? 12 * (1 + 0.15 * Math.max(0, Math.min(1, (${z} - 13) / 2))) : 12; Object.assign(document.body.dataset, { dsz: '${z}', dszBoxes: String(boxes), dszDots: String(dots), dszMid: String(mid.length), dszMidBad: String(mid.filter((f) => ['red', 'gray'].includes(f.properties.color)).length), dszNear: String(near), dszMinPx: px.toFixed(1) }); return true; } } return false; })()`;
/** DS12-C C2 동 상자 하나 위에 마우스(설명) → 누름(그 동으로 · 목록 동별 보기) */
const C_DONG_HOVER = `(async () => { const m = window.__propediaListMap; if (!m) return false; m.jumpTo({ center: [127.0590, 37.4960], zoom: 12 }); await new Promise((r) => { m.once('idle', r); setTimeout(r, 2500); }); const f = m.queryRenderedFeatures(undefined, { layers: ['dong-box'] })[0]; if (!f) return false; const p = m.project(f.geometry.coordinates); m.fire('mousemove', { point: p, lngLat: m.unproject(p), originalEvent: new MouseEvent('mousemove') }); await new Promise((r) => setTimeout(r, 400)); document.body.dataset.dszBjd = String(f.properties.bjd); return !!document.querySelector('[data-testid="v2l-dbox-legend"]'); })()`;
const C_DONG_CLICK = `(async () => { const m = window.__propediaListMap; if (!m) return false; m.jumpTo({ center: [127.0590, 37.4960], zoom: 12 }); await new Promise((r) => { m.once('idle', r); setTimeout(r, 2500); }); const f = m.queryRenderedFeatures(undefined, { layers: ['dong-box'] })[0]; if (!f) return false; const p = m.project(f.geometry.coordinates); m.fire('click', { point: p, lngLat: m.unproject(p), originalEvent: new MouseEvent('click') }); for (let i = 0; i < 20 && !location.search.includes('group=dong'); i++) await new Promise((r) => setTimeout(r, 150)); await new Promise((r) => { m.once('idle', r); setTimeout(r, 2000); }); document.body.dataset.dszAfter = m.getZoom() >= 13 ? 'in' : 'out'; return true; })()`;
/** DS12-C C3 줌 13에서 지도를 끌 때 프레임 시간(p95, ms) — 기준을 넘으면 노랑 글씨부터 숨김(D601 측정 규칙) */
const C_PAN_FRAMES = `(async () => { const m = window.__propediaListMap; if (!m) return false; m.jumpTo({ center: [127.0590, 37.4960], zoom: 13 }); await new Promise((r) => { m.once('idle', r); setTimeout(r, 2500); }); const t = []; let last = performance.now(); let run = true; const tick = (now) => { t.push(now - last); last = now; if (run) requestAnimationFrame(tick); }; requestAnimationFrame(tick); for (let i = 0; i < 6; i++) { m.panBy([i % 2 ? -260 : 260, 120 * (i % 3 - 1)], { duration: 500 }); await new Promise((r) => setTimeout(r, 560)); } run = false; t.sort((a, b) => a - b); document.body.dataset.dszPanP95 = String(Math.round(t[Math.floor(t.length * 0.95)] * 10) / 10); return true; })()`;
/** DS12-C C6 줌 13 첫 그림 — 줌 11에서 idle 뒤 줌 13(대치동)으로 옮기고 idle까지 걸린 시간(세 번 중 가운데 값) */
const C_DRAW_Z13 = `(async () => { const m = window.__propediaListMap; if (!m) return false; const idle = () => new Promise((r) => { m.once('idle', r); setTimeout(r, 5000); }); const xs = []; for (let i = 0; i < 3; i++) { m.jumpTo({ center: [127.0590, 37.4960], zoom: 11 }); await idle(); const t0 = performance.now(); m.jumpTo({ center: [127.0590 + i * 0.004, 37.4960], zoom: 13 }); await idle(); xs.push(performance.now() - t0); } xs.sort((a, b) => a - b); document.body.dataset.dszDrawZ13 = String(Math.round(xs[1])); return true; })()`;
/** DS12-C C4 지하철역·버스를 켜고 줌 16 대치역 — 아이콘이 그려지고, 고른 단지(은마)에서 직선거리 줄이 있는 시설 카드 */
const C_INFRA = `(async () => { const t = document.querySelector('[data-testid="v2l-layerbox-toggle"][aria-expanded="false"]') || document.querySelector('[data-testid="v2l-layers-open"]'); if (t) t.click(); for (let i = 0; i < 20 && !document.querySelector('[data-testid="v2l-layer-subway"]'); i++) await new Promise((r) => setTimeout(r, 150)); for (const id of ['subway', 'bus']) { const b = document.querySelector('[data-testid="v2l-layer-' + id + '"][aria-pressed="false"]'); if (b) b.click(); } const c = document.querySelector('[data-testid="v2l-layer-close"]') || document.querySelector('[data-testid="v2l-layerbox-toggle"][aria-expanded="true"]'); if (c) c.click(); await new Promise((r) => setTimeout(r, 400)); const m = window.__propediaListMap; if (!m) return false; const ll = { lng: 127.063642, lat: 37.494612 }; m.jumpTo({ center: [ll.lng, ll.lat], zoom: 16 }); for (let i = 0; i < 20; i++) { await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); const icons = m.queryRenderedFeatures(undefined, { layers: ['pt-subway', 'pt-bus'].filter((l) => m.getLayer(l)) }); if (!icons.length) continue; document.body.dataset.dszIcons = String(icons.length); const s = m.queryRenderedFeatures(undefined, { layers: ['pt-subway'] })[0] || icons[0]; const p = m.project(s.geometry.coordinates); m.fire('click', { point: p, lngLat: m.unproject(p), originalEvent: new MouseEvent('click') }); for (let j = 0; j < 20 && !document.querySelector('[data-testid="v2l-fac-card"]'); j++) await new Promise((r) => setTimeout(r, 150)); return true; } return false; })()`;
/** DS12-C C5 레이어 패널을 열고 아래 끝이 창 안인지(1280×800에서 스크롤 없음) */
const C_LAYERS = `(async () => { const t = document.querySelector('[data-testid="v2l-layerbox-toggle"][aria-expanded="false"]') || document.querySelector('[data-testid="v2l-layers-open"]'); if (t) t.click(); for (let i = 0; i < 20 && !document.querySelector('[data-testid="v2l-lgroup-reg"]'); i++) await new Promise((r) => setTimeout(r, 150)); await new Promise((r) => setTimeout(r, 300)); const b = document.querySelector('[data-testid="v2l-layerbox"]') || document.querySelector('[data-testid="v2l-layer-sheet"]'); if (!b) return false; const r = b.getBoundingClientRect(); document.body.dataset.dszLayersFit = r.bottom <= 800 && b.scrollHeight <= b.clientHeight + 1 ? 'yes' : 'no'; return true; })()`;
/** DS10 S12 지하철역 점을 켜고 대치역을 누른 것처럼 → 시설 카드(이름·반경) */
const S12_FACILITY = `(async () => { const t = document.querySelector('[data-testid="v2l-layerbox-toggle"][aria-expanded="false"]') || document.querySelector('[data-testid="v2l-layers-open"]'); if (t) t.click(); for (let i = 0; i < 20 && !document.querySelector('[data-testid="v2l-layer-subway"]'); i++) await new Promise((r) => setTimeout(r, 150)); const b = document.querySelector('[data-testid="v2l-layer-subway"][aria-pressed="false"]'); if (b) b.click(); const c = document.querySelector('[data-testid="v2l-layer-close"]') || document.querySelector('[data-testid="v2l-layerbox-toggle"][aria-expanded="true"]'); if (c) c.click(); await new Promise((r) => setTimeout(r, 400)); const m = window.__propediaListMap; if (!m) return false; const ll = { lng: 127.063642, lat: 37.494612 }; const w = m.getContainer().clientWidth; const h = m.getContainer().clientHeight; m.jumpTo({ center: [ll.lng, ll.lat], zoom: 15 }); if (w >= 900) m.panBy([-Math.round(w * 0.22), 0], { duration: 0 }); else m.panBy([0, Math.round(h * 0.25)], { duration: 0 }); for (let i = 0; i < 20; i++) { await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); if (!m.getLayer('x-route') || !m.getSource('pt-subway') || !m.queryRenderedFeatures(m.project([ll.lng, ll.lat]), { layers: ['pt-subway'] }).length) continue; m.fire('click', { point: m.project([ll.lng, ll.lat]), lngLat: ll, originalEvent: new MouseEvent('click') }); await new Promise((r) => { m.once('idle', r); setTimeout(r, 1200); }); const card = document.querySelector('[data-testid="v2l-fac-card"]'); if (card) { /* 카드 가운데를 누르면 카드가 맨 위인지(목록 시트·패널에 가리지 않음) — 머리 없는 브라우저 캡처는 지도 층을 늦게 그릴 수 있어 눈 대신 이것으로 */ const r = card.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (top && card.contains(top)) document.body.dataset.ds12FacTop = '1'; return true; } } return false; })()`;
/** DS10 S6 개발 계획을 켠 뒤 D10(대치동 506 일대 개발행위허가 제한) 구역 가운데를 줌 15에서 누른 것처럼 → 고시 구역 카드 */
const GOSI_CARD_D10 = [
  clickJs('[data-testid="v2d-layer-redev"][aria-pressed="false"]'),
  `(async () => { const m = window.__propediaListMap; if (!m) return false; for (let i = 0; i < 12; i++) { await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); const d = m.getSource('gosi') && m.getSource('gosi').serialize().data; const f = d && d.features && d.features.find((x) => x.properties && x.properties.doc === 'D10'); if (!f) continue; const ring = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates[0][0] : f.geometry.coordinates[0]; const ll = { lng: ring.reduce((s, p) => s + p[0], 0) / ring.length, lat: ring.reduce((s, p) => s + p[1], 0) / ring.length }; m.jumpTo({ center: [ll.lng, ll.lat], zoom: 15 }); /* DS14-A: 오른쪽은 단지 사이드바 — 넓은 창은 왼쪽 목록과 사이드바 사이 가운데(창 가운데)에 그대로 둠 */ await new Promise((r) => { m.once('idle', r); setTimeout(r, 1500); }); m.fire('click', { point: m.project([ll.lng, ll.lat]), lngLat: ll, originalEvent: new MouseEvent('click') }); await new Promise((r) => setTimeout(r, 300)); if (document.querySelector('[data-testid="v2l-gosi-card"]')) return true; } return false; })()`,
].join('\n;;\n');
/**
 * DS10 S11(D540) 처음 보이는 글자 수: 새 화면([data-ui="v2"]) 안 글 조각 중 그려져 있고(숨김·접힘·투명 아님) 첫 화면(창) 안에 들어오는 것의 공백 뺀 글자 수.
 * 열린 더보기 안 글도 보이면 셈(처음 연 상태 그대로 잼 — 장면이 아무것도 누르지 않음). 지도 그림(캔버스) 글은 셀 수 없어 빠진다.
 * 빼는 것: 화면 읽기 전용 글(1px) · 다른 층에 덮인 글 · 모든 화면에 같은 전체 메뉴(위 메뉴·아래 탭).
 */
export const FIRST_TEXT_JS = `(() => {
  const root = document.querySelector('[data-ui="v2"]') || document.body;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n = 0;
  const dump = (window.__ftDump = []);
  // 접힌 <details> 안(요약 줄 밖)은 브라우저가 상자를 남겨 두어도 보이지 않으므로 뺀다(D540)
  const vis = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const p = e.parentElement; if (p && p.tagName === 'DETAILS' && !p.open && e.tagName !== 'SUMMARY') return false; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false; if (e.hasAttribute('hidden')) return false; if (cs.overflow === 'hidden' && e.getBoundingClientRect().width <= 1) return false; } return true; };
  for (let t = w.nextNode(); t; t = w.nextNode()) {
    const s = (t.textContent || '').replace(/\\s+/g, '');
    if (!s || !t.parentElement || !vis(t.parentElement)) continue;
    // 모든 화면에 같은 전체 메뉴(데스크톱 위 메뉴 · 모바일 아래 탭)는 화면 글이 아니라 뺌(전·후 같은 규칙, D540)
    if (t.parentElement.closest('[data-pb="top-nav"], [data-pb="mobile-tab-bar"]')) continue;
    // DS12-C C0-1(D596) 영현 님이 요청한 평수는 가격·n/m와 같은 "결과"로 보아 셈 밖(측정 기준보다 요청이 우선)
    if (t.parentElement.closest('[data-first-text="result"]')) continue;
    const r = document.createRange(); r.selectNodeContents(t);
    // 화면 읽기 프로그램 전용(1px로 잘린) 글 빼고, 다른 층(상세 시트 등)에 덮인 글 빼고 — 그 자리 맨 위 요소가 이 글의 요소(또는 그 안·밖)일 때만
    const el = t.parentElement;
    const rects = [...r.getClientRects()].filter((x) => {
      if (x.width <= 1 || x.height <= 1 || x.bottom <= 0 || x.top >= innerHeight || x.right <= 0 || x.left >= innerWidth) return false;
      const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, x.left + x.width / 2)), Math.min(innerHeight - 1, Math.max(0, x.top + x.height / 2)));
      return !!top && (el.contains(top) || top.contains(el));
    });
    if (rects.length) { n += s.length; dump.push(s); }
  }
  return n;
})()`;
/** 보충 3 #1 접힌 "색 기준" 상자 제목이 첫 화면 창 안에 있고 그 자리 맨 위 요소가 제목(덮이지 않음)이면 body 표시 */
const COLOR_LG_VISIBLE = `(async () => { for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 200)); const s = document.querySelector('[data-testid="v2l-fitlg"] > summary'); if (!s) continue; const d = s.parentElement; const r = s.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const inWin = r.width > 1 && r.height > 1 && x >= 0 && y >= 0 && x < innerWidth && y < innerHeight; const top = inWin ? document.elementFromPoint(x, y) : null; if (inWin && top && s.contains(top) && !d.open && (s.textContent || '').includes('색 기준')) { document.body.dataset.ds10Colorlg = '1'; return true; } } return false; })()`;
/**
 * DS10 보충 2(D538) 구역 카드가 화면 안에 있고 가려지지 않음: 카드의 위·가운데·아래 다섯 점이 모두 창 안이고
 * 그 점에서 맨 위 요소가 카드 안이면 body 표시(좁은 창은 상세가 낮게 내려갔는지도 봄)
 */
const ZONE_CARD_VISIBLE = `(async () => { for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 200)); const c = document.querySelector('[data-testid="v2l-gosi-card"]'); if (!c) continue; const r = c.getBoundingClientRect(); const pts = [[0.5, 0.15], [0.15, 0.5], [0.5, 0.5], [0.85, 0.5], [0.5, 0.9]].map(([x, y]) => [r.left + r.width * x, r.top + r.height * y]); const inWin = pts.every(([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight); const top = pts.every(([x, y]) => { const e = document.elementFromPoint(x, y); return !!e && c.contains(e); }); const d = document.querySelector('[data-testid="v2-detail"]'); const lowOk = innerWidth >= 900 || (d && d.getAttribute('data-low') === '1'); if (inWin && top && lowOk) { document.body.dataset.ds10CardVisible = '1'; return true; } } return false; })()`;
/**
 * 새로 채운 단지를 고른 상세(?c=)에서 지도 고른 점(sel 소스)이 그려졌으면 body 표시 — 결과 핀은 조건(프리셋)에 따라 빠질 수 있어
 * "지도에 점이 생겼다"는 고른 점으로 본다(전에는 점이 없어 고른 점도 비어 있었다).
 */
// DS5-5 근처 중개사무소·내 AI 링크(은마) · 성남 쪽 단지 생활(세곡동 신동아파밀리에3단지) · 지도 점 없는 단지 카드 · /pro 띠 · 아래쪽 구역이 늦게 뜨지 않음
const DS55 = { eunma: 'kapt-A13583507', seongnam: 'kapt-A13519003' } as const;
const DS55_TOUCH = '.v2d button, .v2d a, [data-testid="pro-banner-home"]';
/** 상세 맨 끝까지 내린 뒤에도 아래쪽 덩어리 자리(v2d-lower-wait)가 없고 내 AI 링크가 있음 */
const scrollDetailEnd = `(async () => { for (let i = 0; i < 20; i++) { const s = document.querySelector('.v2d-scroll'); if (s) s.scrollTop = s.scrollHeight; if (document.querySelector('[data-testid="v2d-ai"]') && !document.querySelector('[data-testid="v2d-lower-wait"]')) { document.querySelector('[data-testid="v2d-ai"]').scrollIntoView({ block: 'end' }); document.body.dataset.ds55End = '1'; return true; } await new Promise((r) => setTimeout(r, 100)); } return false; })()`;
const openBrokers = (more: boolean) =>
  `(async () => { const b = document.querySelector('[data-testid="v2d-brokers-open"]'); if (!b) return false; b.scrollIntoView({ block: 'center' }); b.click(); for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 150)); if (document.querySelector('[data-testid="v2d-broker-row"]')) break; } ${more ? "const m = document.querySelector('[data-testid=\"v2d-brokers-more\"]'); if (!m) return false; m.click(); await new Promise((r) => setTimeout(r, 150));" : ''} document.querySelector('[data-testid="v2d-brokers"]').scrollIntoView({ block: 'start' }); return true; })()`;

const pinHas = () =>
  `(async () => { for (let i = 0; i < 20; i++) { const m = window.__propediaListMap; const s = m && m.getSource('sel'); const fs = s && s.serialize().data.features; if (fs && fs.length > 0 && Number.isFinite(fs[0].geometry.coordinates[0])) { document.body.dataset.ds54Pin = '1'; return true; } await new Promise((r) => setTimeout(r, 500)); } return false; })()`;

/** 모바일 아래 시트를 전체로 올린 뒤 담기 알약 */
const OPEN_CART = [clickJs('.pb-sheet__handle'), clickJs('[data-testid="v2l-cart-pill"]')].join('\n;;\n');

/**
 * DS13 홈: 제목이 n번째 문장이 되면 마우스를 올린 것처럼 멈추고(타이머 정지), 움직임을 그 자리에서 멈춰 고정한 그림을 찍는다.
 * mid = 들어오는 중(올라오기 300/400ms · 강조 펼치기 150/300ms), 아니면 다 그려진 뒤.
 */
const heroAt = (idx: number, mid: boolean) =>
  `(async () => { const h = () => document.querySelector('[data-testid="home-hero"]'); for (let i = 0; i < 160 && !(h() && h().getAttribute('data-idx') === '${idx}'); i++) await new Promise((r) => setTimeout(r, 50)); const el = h(); if (!el) return false; ${mid ? '' : 'await new Promise((r) => setTimeout(r, 900));'} el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); ${mid ? "for (const a of el.getAnimations({ subtree: true })) { a.pause(); a.currentTime = a.animationName === 'v2h-sweep' ? 550 : 300; }" : ''} document.body.dataset.ds13Hero = '${idx}${mid ? '-mid' : ''}'; return true; })()`;
const homeSearchJs = (text: string) =>
  `(async () => { const i = document.querySelector('[data-testid="home-search-input"]'); if (!i) return false; i.focus(); for (let k = 0; k < 40; k++) { await new Promise((r) => setTimeout(r, 150)); const set = Object.getOwnPropertyDescriptor(i.constructor.prototype, 'value').set; set.call(i, ${JSON.stringify(text)}); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 100)); if (document.querySelector('[data-testid="home-search-hit"], [data-testid="home-search-empty"]')) return true; } return false; })()`;
const HOME_READY = '[data-testid="home-v2"]';
/** DS13 H4 14문장 모두 줄마다 한 줄에 드는지: 제목과 같은 글꼴로 줄을 하나씩 그려 너비를 재고(본문 폭과 비교) body에 넘친 줄 수·가장 넓은 줄(em) */
const HERO_FIT = `(async () => { const h = document.querySelector('[data-testid="home-hero"]'); if (!h) return false; await document.fonts.ready; const box = h.parentElement.getBoundingClientRect().width; const fs = parseFloat(getComputedStyle(h).fontSize); const t = document.createElement('div'); t.className = 'v2h-hero'; t.style.cssText = 'position:absolute;visibility:hidden;height:auto;width:auto'; h.parentElement.appendChild(t); let over = 0, max = 0; for (const s of ${JSON.stringify([...HERO_SENTENCES.known, ...HERO_SENTENCES.unknown])}) for (const line of s.split(' / ')) { const m = /^(.*)\\[(.+)\\](.*)$/.exec(line); const sp = document.createElement('span'); sp.className = 'v2h-hero__line'; sp.style.display = 'inline-block'; if (m) { sp.append(m[1]); const k = document.createElement('mark'); k.className = 'v2h-hi'; k.textContent = m[2]; sp.append(k, m[3]); } else sp.textContent = line; t.appendChild(sp); const w = sp.getBoundingClientRect().width; max = Math.max(max, w / fs); if (w > box + 0.5) over++; sp.remove(); } t.remove(); document.body.dataset.ds13Over = String(over); document.body.dataset.ds13MaxEm = max.toFixed(2); document.body.dataset.ds13Fs = String(Math.round(fs)); return true; })()`;
const HOME_UNKNOWN = clickJs('[data-testid="home-toggle"] [role="tab"]:nth-of-type(2)');
/** 홈 검색 '은마' → 후보 은마 누름 → 확인 요청 1단계가 다 그려질 때까지 */
const HOME_PICK_EUNMA = [
  homeSearchJs('은마'),
  clickJs('[data-testid="home-search-hit"][data-cx="kapt-A13583507"]'),
  `(async () => { for (let i = 0; i < 60 && !document.querySelector('[data-testid="v2r-page"][data-ready]'); i++) await new Promise((r) => setTimeout(r, 200)); return true; })()`,
].join('\n;;\n');

/** DS14-A 지도에서 맞는 단지(초록·파랑 점) 하나를 줌 16에서 누름 → 좁은 창은 고른 카드의 "자세히"(D617) → 사이드바가 뜰 때까지 */
const DS14_PIN_CLICK = `(async () => { const m = window.__propediaListMap; if (!m) return false; for (let k = 0; k < 10 && !(m.getSource('cx') && m.getSource('cx').serialize().data); k++) await new Promise((r) => setTimeout(r, 300)); const d = m.getSource('cx') && m.getSource('cx').serialize().data; const f = d && d.features && d.features.find((x) => x.properties && (x.properties.color === 'green' || x.properties.color === 'blue') && x.properties.band); if (!f) return false; const c = f.geometry.coordinates; m.jumpTo({ center: c, zoom: 16 }); await new Promise((r) => { m.once('idle', r); setTimeout(r, 3000); }); const ll = { lng: c[0], lat: c[1] }; m.fire('click', { point: m.project([ll.lng, ll.lat]), lngLat: ll, originalEvent: new MouseEvent('click') }); for (let i = 0; i < 20 && !document.querySelector('[data-testid="v2-sidebar"], [data-testid="v2l-detail"]'); i++) await new Promise((r) => setTimeout(r, 150)); const b = document.querySelector('[data-testid="v2l-detail"]'); if (b) b.click(); for (let i = 0; i < 40 && !document.querySelector('[data-testid="v2-sidebar"]'); i++) await new Promise((r) => setTimeout(r, 150)); await new Promise((r) => setTimeout(r, 800)); return true; })()`;
/** DS14-A 실거래가 탭 그래프가 그려질 때까지 */
const DS14_TRADE_READY = '[data-testid="v2s-trade"] [data-testid="v2s-chart-svg"], [data-testid="v2s-trade"] [data-testid="v2s-chart-none"], [data-testid="v2s-none"]';
/** 래미안 대치 팰리스 — 평형 구간 넷 · 해제 거래 있음 · 정비사업 밖(DS14-A 견본) */
const DS14_MULTI = 'kapt-A10027800';

/** DS14-B 공시가격 탭이 다 그려짐(자료 있음 · 칩 자료 없음 · 오피스텔 · 자료 없음) */
const DS14B_READY = '[data-testid="v2s-pub-chart"], [data-testid="v2s-pub-band-none"], [data-testid="v2s-pub-officetel"], [data-testid="v2s-pub-none"]';
/** 최근 3개월 거래 없는 큰 아파트(공시가격 탭이 먼저 열림) · 오피스텔 */
const DS14B_NO_RECENT = 'kapt-A10024216';
const DS14B_OFFI = 'OF-1168010100-c672ba7f';
/** 공시가격 탭에서 칩을 고른 뒤 실거래가 탭으로 — 같은 칩이 골라져 있음 */
const DS14B_SHARE = `(async () => { ${'const w = async (s) => { for (let i = 0; i < 40 && !document.querySelector(s); i++) await new Promise((r) => setTimeout(r, 150)); return document.querySelector(s); };'} const b = await w('[data-testid="v2s-pub-band-102~135"]:not([disabled])'); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 400)); document.querySelector('[data-testid="v2s-tab-trade"]').click(); await w('[data-testid="v2s-trade"] [data-testid="v2s-chart-svg"]'); await new Promise((r) => setTimeout(r, 600)); return true; })()`;

/** DS14-C 추정가 견본: 대치아이파크(최근 3개월 거래 없음 · 칩 넷 모두 추정 · 102~135 차이 경고) · 수서주공(첫 칩 방법 부족) · 도곡대림아크로빌(첫 칩 차이 큼) */
const DS14C_EST = 'kapt-A13528102';
const DS14C_FEW = 'kapt-A13522008';
const DS14C_SPREAD = 'kapt-A13527014';
/** N2c 목록에 남는 단지 중 카드 평형(30)에 추정가가 있는 단지 — 동원스위트뷰역삼 */
const DS14C_CARD = 'aptseq-11680-4667';
const DS14C_READY = '[data-testid="v2s-est"]';
const DS14C_OPEN_MORE = waitClickJs('[data-testid="v2s-est"] summary');
const DS14C_WARN = waitClickJs('[data-testid="v2s-pub-band-102~135"]:not([disabled])');

/**
 * DS15 홈 배치 재기. M() = 지금 자리(창 맨 위 기준 — 스크롤 0). 묶음 = 제목 윗끝 ~ 아래 칸 아랫끝(아래 칸 = `.v2h-slot`, 없으면(고치기 전) 검색창·카드 묶음).
 * "화면 아래" = 창 아래, 휴대폰은 아래 탭 막대 윗끝(D643). 묶음 세로 중심 % = 상단바 아래 영역(창 높이 − 상단바) 기준.
 */
const DS15_M = `const M = () => { const q = (s) => document.querySelector(s); const R = (s) => { const e = q(s); return e ? e.getBoundingClientRect() : null; };
  const nav = q('.pb-topnav'); const navH = nav && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect().height : 0;
  const H = innerHeight; const tab = R('.pb-tabbar'); const vis = tab && tab.height > 0 ? Math.min(H, tab.top) : H;
  const hero = R('[data-testid="home-hero"]'), tog = R('[data-testid="home-toggle"]'), box = R('.v2h-search__box'), ways = R('[data-testid="home-ways"]'), slot = R('.v2h-slot'), foot = R('[data-testid="home-footer"]');
  const lowTop = box ? box.top : ways ? ways.top : hero.bottom; const lowBottom = slot ? slot.bottom : box ? box.bottom : ways ? ways.bottom : hero.bottom;
  const r1 = (x) => Math.round(x * 10) / 10;
  return { w: innerWidth, H, navH: r1(navH), area: r1(H - navH), vis: r1(vis), heroTop: r1(hero.top), gapTitle: r1(tog.top - hero.bottom), togTop: r1(tog.top), gapToggle: r1(lowTop - tog.bottom), lowTop: r1(lowTop), lowBottom: r1(lowBottom),
    searchBottom: box ? r1(box.bottom) : null, footTop: r1(foot.top), footBottom: r1(foot.bottom), center: r1((((hero.top + lowBottom) / 2) - navH) / (H - navH) * 100), fits: lowBottom <= vis }; };`;
/** 고친 뒤 기준(L1·L2·L5): 묶음이 들어가면 중심 42~52% · 바닥글 아랫끝 화면 아래 40px 안, 안 들어가면 검색창(카드면 첫 카드 윗부분)이 첫 화면에 보임 · 간격 최솟값(L2 표 · D643) */
const DS15_OK = `const ok = (m) => { const desk = m.w >= 1024; const p = [];
  if (m.gapTitle < (desk ? 40 : 36) - 0.5) p.push('제목↔토글 ' + m.gapTitle);
  if (m.gapToggle < (desk ? 36 : 36) - 0.5) p.push('토글↔아래 칸 ' + m.gapToggle);
  if (m.fits) { if (m.center < 42 || m.center > 52) p.push('중심 ' + m.center + '%'); if (m.vis - m.footBottom > 40) p.push('바닥글 아래 여백 ' + Math.round(m.vis - m.footBottom)); }
  else if ((m.searchBottom ?? m.lowTop + 44) > m.vis) p.push('검색창이 첫 화면 밖');
  return p; };`;
const ds15Js = (body: string) =>
  `(async () => { ${DS15_M} ${DS15_OK} const after = ${process.env.DS15_PHASE === 'before' ? 'false' : 'true'}; await document.fonts.ready; window.scrollTo(0, 0); await new Promise((r) => setTimeout(r, 400)); const W = (ms) => new Promise((r) => setTimeout(r, ms)); ${body} return true; })()`;
const ds15Set = (info: string, probs: string) =>
  `document.body.dataset.ds15Info = ${info}; const P = after ? ${probs} : []; document.body.dataset.ds15Problems = P.join(' · '); if (!P.length) document.body.dataset.ds15Ok = '1';`;
const ds15Fmt = `(m) => '중심 ' + m.center + '% · 들어감 ' + (m.fits ? '예' : '아니오') + ' · 상단바 아래 ' + m.area + ' · 제목 윗끝 ' + m.heroTop + ' · 제목↔토글 ' + m.gapTitle + ' · 토글↔아래 칸 ' + m.gapToggle + ' · 검색창 아랫끝 ' + m.searchBottom + ' · 묶음 아랫끝 ' + m.lowBottom + ' · 바닥글 ' + m.footTop + '~' + m.footBottom + ' / 보이는 아래 ' + m.vis`;
/** 지금 자리 하나 */
const DS15_ONE = ds15Js(`const m = M(); const f = ${ds15Fmt}; ${ds15Set('f(m)', 'ok(m)')}`);
/** 동작 전후 자리(제목·토글(·검색창) 윗끝 차이 ≤ 1px) */
const ds15Diff = (act: string, withBox: boolean) =>
  ds15Js(
    `const a = M(); ${act} const b = M(); const f = ${ds15Fmt}; const d = Math.max(Math.abs(a.heroTop - b.heroTop), Math.abs(a.togTop - b.togTop)${withBox ? ', Math.abs((a.lowTop ?? 0) - (b.lowTop ?? 0))' : ''}); ` +
      ds15Set(`'움직임 ' + (Math.round(d * 10) / 10) + 'px · 전 ' + f(a) + ' · 뒤 ' + f(b)`, `(d > 1 ? ['움직임 ' + d + 'px'] : []).concat(ok(a), ok(b))`),
  );
const DS15_TOGGLE = `document.querySelector('[data-testid="home-toggle"] [role="tab"]:nth-of-type(2)').click(); await W(700);`;
const DS15_SEARCH = `const i = document.querySelector('[data-testid="home-search-input"]'); i.focus(); for (let k = 0; k < 40 && !document.querySelector('[data-testid="home-search-hit"]'); k++) { await W(150); Object.getOwnPropertyDescriptor(i.constructor.prototype, 'value').set.call(i, '대치'); i.dispatchEvent(new Event('input', { bubbles: true })); await W(120); } await W(300);`;
/** 제목이 두 번 바뀌는 동안(5초마다) 레이아웃 이동 합(CLS ≤ 0.01) */
const DS15_CLS = ds15Js(
  `let cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); await W(11500); ` +
    ds15Set(`'CLS ' + cls.toFixed(4)`, `cls > 0.01 ? ['CLS ' + cls.toFixed(4)] : []`),
);
export const DS15_SIZES = [
  [360, 640],
  [390, 844],
  [1280, 720],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
] as const;
const DS15_EXPECT = process.env.DS15_PHASE === 'before' ? 'body[data-ds15-info]' : 'body[data-ds15-ok="1"]';

export const DS3_SECTIONS: Record<Ds3Mode, { report: string; title: string; scenes: Ds3Scene[]; dir?: string; widths?: readonly number[]; sizes?: readonly (readonly [number, number])[]; touch?: string }> = {
  // DS15 홈 배치(D643): 묶음 세로 중심 · 간격 · 토글·검색 후보에도 안 움직임 · 바닥글 맨 아래 · 로그인 전후 · CLS · 14문장 줄
  ds15: {
    report: process.env.DS15_PHASE === 'before' ? 'DS15_HOME_BEFORE_RUN.md' : 'DS15_HOME.md',
    title: process.env.DS15_PHASE === 'before' ? '홈 배치 — 고치기 전 측정(DS15 L0)' : '홈 배치 — 묶음을 가운데 쪽으로(DS15)',
    dir: process.env.DS15_PHASE === 'before' ? 'ds15/before' : 'ds15/after',
    widths: [],
    sizes: DS15_SIZES,
    touch: '.v2h button, .v2h a, .v2h input, .pb-topnav a',
    scenes: [
      { name: 'known', path: '/', preset: null, ready: HOME_READY, actions: DS15_ONE, expect: DS15_EXPECT },
      { name: 'unknown', path: '/', preset: null, ready: HOME_READY, actions: [HOME_UNKNOWN, DS15_ONE].join('\n;;\n'), expect: DS15_EXPECT },
      { name: 'toggle-still', path: '/', preset: null, ready: HOME_READY, actions: ds15Diff(DS15_TOGGLE, false), expect: DS15_EXPECT, noShot: true },
      { name: 'search-open', path: '/', preset: null, ready: HOME_READY, actions: ds15Diff(DS15_SEARCH, true), expect: DS15_EXPECT },
      { name: 'in-known', path: '/?home=1', preset: 'N2c', review: {}, ready: HOME_READY, actions: DS15_ONE, expect: DS15_EXPECT },
      { name: 'in-unknown', path: '/?home=1', preset: 'N2c', review: {}, ready: HOME_READY, actions: [HOME_UNKNOWN, DS15_ONE].join('\n;;\n'), expect: DS15_EXPECT },
      { name: 'in-toggle-still', path: '/?home=1', preset: 'N2c', review: {}, ready: HOME_READY, actions: ds15Diff(DS15_TOGGLE, false), expect: DS15_EXPECT, noShot: true },
      { name: 'hero-fit', path: '/', preset: null, ready: HOME_READY, actions: HERO_FIT, expect: 'body[data-ds13-over="0"]', noShot: true },
      { name: 'cls', path: '/', preset: null, ready: HOME_READY, actions: DS15_CLS, expect: DS15_EXPECT, noShot: true, noCopy: true },
    ],
  },
  // DS14-C(D634~D641) 최근 거래가 없는 평형의 추정가 — 공시가격 탭 맨 위 · 요약 탭 머리 · 고른 단지 카드 · 확인 요청 머리(지도에는 없음)
  'ds14-c': {
    report: 'DS14_C.md',
    title: '최근 거래가 없는 단지의 추정가(DS14-C)',
    dir: 'ds14/C',
    widths: [360, 390, 1280],
    touch: '.v2s button, .v2s a, .v2s summary, .v2pp-x, .v2pp-handle',
    scenes: [
      { name: 'est-pub', path: `${ds52Path(DS14C_EST)}&t=pub`, preset: 'N2c', ready: DS14C_READY, expect: '[data-testid="v2s-est-value"]' },
      { name: 'est-more', path: `${ds52Path(DS14C_EST)}&t=pub`, preset: 'N2c', ready: DS14C_READY, actions: DS14C_OPEN_MORE, expect: '[data-testid="v2s-est"] details[open] [data-testid="v2s-est-more"]' },
      { name: 'est-warn', path: `${ds52Path(DS14C_EST)}&t=pub`, preset: 'N2c', ready: DS14C_READY, actions: DS14C_WARN, expect: '[data-testid="v2s-est-warn"]' },
      { name: 'est-few', path: `${ds52Path(DS14C_FEW)}&t=pub`, preset: 'N2c', ready: DS14C_READY, expect: '[data-testid="v2s-est"][data-none="few"]' },
      { name: 'est-spread', path: `${ds52Path(DS14C_SPREAD)}&t=pub`, preset: 'N2c', ready: DS14C_READY, expect: '[data-testid="v2s-est"][data-none="spread"]' },
      { name: 'est-head', path: `${ds52Path(DS14C_EST)}&t=sum`, preset: 'N2c', ready: '[data-testid="v2-sidebar"][data-tab="sum"]', expect: '[data-testid="v2d-price-est"]' },
      { name: 'est-card', path: `/list?type=apt&c=${DS14C_CARD}`, preset: 'N2c', ready: '[data-testid="v2l-selected-card"]', expect: '[data-testid="v2l-selected-card"] [data-testid="v2-price-est-recent"]' },
      { name: 'est-check', path: '/check/new?step=1', preset: 'N2c', cart: [DS14C_EST], ready: '[data-testid="v2r-page"][data-ready]', expect: '[data-testid="v2r-row-head"]', expectPath: '/check/new' },
      // DS15 P1-1: 최근 3개월 거래가 없어 공시가격 탭이 저절로 먼저 열린 상태(주소에 t= 없음) 그대로 글 검사 — 아파트 · 오피스텔
      { name: 'first-pub-apt', path: ds52Path(DS14C_EST), preset: 'N2c', ready: DS14C_READY, expect: '[data-testid="v2-sidebar"][data-tab="pub"] [data-testid="v2s-first-pub"]' },
      { name: 'first-pub-offi', path: ds52Path(DS14B_OFFI, 'officetel'), preset: 'N2c', ready: DS14B_READY, expect: '[data-testid="v2-sidebar"][data-tab="pub"] [data-testid="v2s-pub-officetel"]' },
    ],
  },
  // DS14-B(D630~D633) 사이드바 공시가격 탭 · 평형 칩 공유 · 거래 없으면 공시가격 먼저 · 오피스텔 · 면적 ⓘ(B-pre D629)
  'ds14-b': {
    report: 'DS14_B.md',
    title: '사이드바 공시가격 탭(DS14-B)',
    dir: 'ds14/B',
    widths: [360, 390, 1280],
    touch: '.v2s button, .v2s a, .v2pp-x, .v2pp-handle',
    scenes: [
      { name: 'pub', path: `${ds52Path(DS14_MULTI)}&t=pub`, preset: 'N2c', ready: DS14B_READY, expect: '[data-testid="v2s-pub-house"] [data-testid="v2s-pub-chart"][role="img"]' },
      { name: 'pub-land', path: `${ds52Path(DS54.self)}&t=pub`, preset: 'N2c', ready: DS14B_READY, expect: '[data-testid="v2s-pub-land"] [data-testid="v2s-land-chart"]' },
      { name: 'pub-share', path: `${ds52Path(DS14_MULTI)}&t=pub`, preset: 'N2c', ready: DS14B_READY, actions: DS14B_SHARE, expect: '[data-testid="v2s-trade"][data-band="102~135"]' },
      { name: 'pub-first', path: ds52Path(DS14B_NO_RECENT), preset: 'N2c', ready: '[data-testid="v2-sidebar"]', expect: '[data-testid="v2-sidebar"][data-tab="pub"] [data-testid="v2s-first-pub"]' },
      { name: 'pub-officetel', path: `${ds52Path(DS14B_OFFI, 'officetel')}&t=pub`, preset: 'N2c', ready: DS14B_READY, expect: '[data-testid="v2s-pub-officetel"] a[href^="https://www.hometax.go.kr"]' },
      { name: 'trade-area-help', path: `${ds52Path(DS14_MULTI)}&t=trade`, preset: 'N2c', ready: DS14_TRADE_READY, actions: waitClickJs('[data-testid="v2s-area-help"] button'), expect: '[data-testid="v2s-area-help"] [data-more="body"]:not([hidden])' },
    ],
  },
  // DS14-A(D616~D626) 단지 오른쪽 사이드바 · 실거래가 탭 · 개발 계획 패널과 한 자리 · `/complex/:id` 직접 · 확인 요청 머리줄
  'ds14-a': {
    report: 'DS14_A.md',
    title: '단지 사이드바·실거래가 탭(DS14-A)',
    dir: 'ds14/A',
    widths: [360, 390, 1280],
    touch: '.v2s button, .v2s a, .v2pp-x, .v2pp-handle',
    scenes: [
      { name: 'list-no-sidebar', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, expect: 'body:not(:has([data-testid="v2-sidebar"])) [data-testid="list-v2"]' },
      { name: 'map-pin', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: DS14_PIN_CLICK, expect: '[data-testid="v2-sidebar"][data-tab] [role="tablist"]' },
      { name: 'summary', path: ds52Path(DS14_MULTI), preset: 'N2c', ready: '[data-testid="v2-sidebar"]', expect: '[data-testid="v2-sidebar"][data-tab="sum"] [data-testid="v2-detail"]' },
      { name: 'trade', path: `${ds52Path(DS14_MULTI)}&t=trade`, preset: 'N2c', ready: DS14_TRADE_READY, expect: '[data-testid="v2s-trade"][data-period="3y"] [data-testid="v2s-summary"]' },
      { name: 'trade-band', path: `${ds52Path(DS14_MULTI)}&t=trade`, preset: 'N2c', ready: DS14_TRADE_READY, actions: waitClickJs('[data-testid="v2s-band-102~135"]'), expect: '[data-testid="v2s-trade"][data-band="102~135"] [data-testid="v2s-chart-svg"]' },
      { name: 'trade-all', path: `${ds52Path(DS14_MULTI)}&t=trade`, preset: 'N2c', ready: DS14_TRADE_READY, actions: waitClickJs('[data-testid="v2s-period-all"]'), expect: '[data-testid="v2s-trade"][data-period="all"] [data-testid="v2s-chart-svg"]' },
      { name: 'trade-eunma', path: `${ds52Path(DS54.self)}&t=trade`, preset: 'N2c', ready: DS14_TRADE_READY, expect: '[data-testid="v2s-trade"] [data-kind="cancel"]' },
      { name: 'plan-from-sidebar', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2-detail"]', actions: waitClickJs('[data-testid="v2d-redev-open"]'), expect: 'body:not(:has([data-testid="v2-sidebar"])) [data-testid="v2-plan-panel"]' },
      { name: 'plan-from-map', path: ds52Path(DS14_MULTI), preset: 'N2c', ready: LIST_READY, actions: C1_MAP_CLICK, expect: 'body:not(:has([data-testid="v2-sidebar"])) [data-testid="v2-plan-panel"]' },
      { name: 'complex-direct', path: `/complex/${DS14_MULTI}`, preset: 'N2c', ready: '[data-testid="v2-sidebar"]', expect: '[data-testid="v2-sidebar"][data-cx]', expectPath: '/list' },
      { name: 'complex-direct-nocond', path: `/complex/${DS54.self}`, preset: null, ready: '[data-testid="v2-sidebar"]', expect: '[data-testid="v2-sidebar"] [data-testid="v2d-nocond"]', expectPath: '/list' },
      { name: 'check-head', path: '/check/new?step=1', preset: 'N2c', cart: [DS54.self, DS14_MULTI], ready: '[data-testid="v2r-page"][data-ready]', expect: '[data-testid="v2r-row-head"]', expectPath: '/check/new' },
    ],
  },
  // DS13 새 홈(D604~D612): 두 토글 · 문장 3개(가운데 장면 포함) · 검색 후보 → 확인 요청 · 결과 없음 · 카드 둘 → 다음 화면 · 로그인한 사람 상단바 · 이용 방법 안내
  // DS13-F F4(D613) 홈 검색 → 단지 → 확인 요청 1단계: 조건 없음(막지 않음 · 안내 한 줄 · 사는 방식·언제쯤) / 조건 있음(기존 그대로)
  'ds13-f': {
    report: 'DS13_F.md',
    title: '홈에서 확인 요청 — 조건 없음·있음(DS13-F)',
    dir: 'ds13/f',
    widths: [360, 1280],
    touch: '.v2r button, .v2r a, .v2h button, .v2h input',
    scenes: [
      { name: 'pick-nocond', path: '/', preset: null, ready: HOME_READY, actions: HOME_PICK_EUNMA, expect: '[data-testid="v2r-page"][data-step="1"][data-state="ready"] [data-testid="v2r-nocond"]', expectPath: '/check/new' },
      { name: 'pick-cond', path: '/?home=1', preset: 'N2c', ready: HOME_READY, actions: HOME_PICK_EUNMA, expect: 'body:not(:has([data-testid="v2r-nocond-note"])) [data-testid="v2r-page"][data-step="1"][data-state="ready"]', expectPath: '/check/new' },
    ],
  },
  ds13: {
    report: 'DS13_HOME.md',
    title: '새 홈(DS13)',
    dir: process.env.DS13_PHASE === 'before' ? 'ds13/before' : 'ds13/after',
    widths: [360, 390, 1280, 1440],
    touch: '.v2h button, .v2h a, .v2h input, .pb-topnav a',
    scenes: [
      { name: 'known', path: '/', preset: null, ready: HOME_READY, expect: '[data-testid="home-search-input"]', expectPath: '/' },
      { name: 'unknown', path: '/', preset: null, ready: HOME_READY, actions: HOME_UNKNOWN, expect: '[data-testid="home-ways"] [data-testid="home-way-import"]' },
      { name: 'hero-fit', path: '/', preset: null, ready: HOME_READY, actions: HERO_FIT, expect: 'body[data-ds13-over="0"]', noShot: true },
      { name: 'hero-1', path: '/', preset: null, ready: HOME_READY, actions: heroAt(0, false), expect: 'body[data-ds13-hero="0"]' },
      { name: 'hero-2-mid', path: '/', preset: null, ready: HOME_READY, actions: heroAt(1, true), expect: 'body[data-ds13-hero="1-mid"] .v2h-hero__s.is-in' },
      { name: 'hero-3', path: '/', preset: null, ready: HOME_READY, actions: heroAt(2, false), expect: 'body[data-ds13-hero="2"]' },
      { name: 'search-hits', path: '/', preset: null, ready: HOME_READY, actions: homeSearchJs('대치'), expect: '[data-testid="home-search-hit"]' },
      { name: 'search-chosung', path: '/', preset: null, ready: HOME_READY, actions: homeSearchJs('ㅇㅁ'), expect: '[data-testid="home-search-hit"][data-cx="kapt-A13583507"]', noShot: true },
      {
        name: 'search-pick',
        path: '/?home=1',
        preset: 'N2c',
        ready: HOME_READY,
        actions: [homeSearchJs('은마'), clickJs('[data-testid="home-search-hit"][data-cx="kapt-A13583507"]'), `(async () => { for (let i = 0; i < 60 && !document.querySelector('[data-testid="v2r-page"][data-ready]'); i++) await new Promise((r) => setTimeout(r, 200)); return true; })()`].join('\n;;\n'),
        expect: '[data-testid="v2r-page"][data-step="1"]',
        expectPath: '/check/new',
      },
      { name: 'search-pick-nocond', path: '/', preset: null, ready: HOME_READY, actions: HOME_PICK_EUNMA, expect: '[data-testid="v2r-page"][data-step="1"] [data-testid="v2r-nocond-note"]', expectPath: '/check/new' },
      { name: 'search-empty', path: '/', preset: null, ready: HOME_READY, actions: homeSearchJs('없는단지이름'), expect: '[data-testid="home-search-empty"] [data-testid="home-search-to-unknown"]' },
      { name: 'card-start', path: '/', preset: null, ready: HOME_READY, actions: [HOME_UNKNOWN, clickJs('[data-testid="home-way-start"]')].join('\n;;\n'), expect: '[data-testid="questions-v2"]', expectPath: '/start' },
      { name: 'card-import', path: '/', preset: null, ready: HOME_READY, actions: [HOME_UNKNOWN, clickJs('[data-testid="home-way-import"]')].join('\n;;\n'), expect: '[data-testid="import-paste-pane"]', expectPath: '/import' },
      { name: 'signed-in', path: '/?home=1', preset: 'N2c', review: {}, ready: HOME_READY, actions: HOME_UNKNOWN, expect: 'body:has([data-testid="topnav-me"]):has([data-testid="topnav-start"]):not(:has([data-testid="topnav-signup"])) [data-testid="home-has-cond"]' },
      { name: 'guide', path: '/?home=1#how', preset: null, ready: '[data-testid="home-guide"]', expect: '[data-testid="home-faq"]' },
    ],
  },
  'ds3-home': {
    report: 'DS3_HOME.md',
    title: '새 홈 `/`(DS3-1)',
    scenes: [
      { name: 'home-first', path: '/', preset: null, ready: '[data-testid="home-v2"]', expectPath: '/' },
      { name: 'home-revisit', path: '/', preset: 'N1c', ready: '[data-testid="list-ready"], [data-testid="page-title"]', expectPath: '/list', noCopy: true },
      { name: 'home-forced', path: '/?home=1', preset: 'N1c', ready: '[data-testid="home-v2"]', expectPath: '/', noShot: true },
    ],
  },
  'ds3-login': {
    report: 'DS3_LOGIN.md',
    title: '새 로그인 `/login`(DS3-2)',
    scenes: [
      { name: 'login', path: '/login', preset: null, ready: '[data-testid="login-v2"][data-ready="login"]', expectPath: '/login' },
      { name: 'login-email', path: '/login', preset: null, ready: '[data-testid="login-v2"][data-ready="login"]', actions: clickJs('[data-testid="login-email-summary"]'), expect: '[data-testid="login-email-more"][open]' },
    ],
  },
  'ds3-start': {
    report: 'DS3_START.md',
    title: '새 질문 `/start`(DS3-3)',
    scenes: [
      // 대표 질문(집 쓰임·돈·자주 가는 곳) + 마지막 질문 + 내 조건 패널 세 상태(빈 · 일부 · 거의 다)
      { name: 'start-q1', path: '/start', preset: null, ready: '[data-testid="questions-v2"]', expect: '[data-testid="live-count"][data-n]' },
      { name: 'start-q2-cash', path: '/start?step=2', preset: null, ready: '[data-testid="v2q-cash"]', actions: clickJs('[data-testid="v2q-cash"] button:nth-of-type(3)'), expect: '[data-testid="v2q-cash"] [aria-pressed="true"]' },
      { name: 'start-q3-loan', path: '/start?step=3', preset: null, ready: '[data-testid="v2q-loan"]', actions: clickJs('[data-testid="v2q-loan"] button:nth-of-type(1)'), expect: '[data-testid="v2q-income"]' },
      { name: 'start-q5-commute', path: '/start?step=5', preset: null, ready: '[data-testid="v2q-hub"]', actions: clickJs('[data-testid="v2q-hub"] button:nth-of-type(1)'), expect: '[data-testid="v2q-minutes"]' },
      { name: 'start-q7-last', path: '/start?step=7', preset: 'N1c', ready: '[data-testid="v2q-move-in"]', expect: '[data-testid="live-count"][data-n]' },
    ],
  },
  'ds3-import': {
    report: 'DS3_IMPORT.md',
    title: '새 가져오기 `/import`(DS3-4)',
    scenes: [
      { name: 'import-paste', path: '/import', preset: null, ready: '[data-testid="import-paste-pane"]' },
      // 결과(✓ 넷 이상 · ? 하나 이상 · 추측 하나 이상): 가져오기 질문 형식의 답을 넣고 뽑아내기
      {
        name: 'import-understood',
        path: '/import',
        preset: null,
        ready: '[data-testid="import-paste-pane"]',
        actions: [setTextJs('[data-testid="import-paste"]', IMPORT_SAMPLE), clickJs('[data-testid="import-read"]')].join('\n;;\n'),
        expect: '[data-testid="import-understood"] [data-found="0"]',
      },
      { name: 'import-connect', path: '/import#connect', preset: null, ready: '[data-testid="import-connect-pane"]' },
    ],
  },
  'ds3-profile': {
    report: 'DS3_PROFILE.md',
    title: '새 직접 고르기 `/profile`(DS3-5)',
    scenes: [
      { name: 'profile-empty', path: '/profile', preset: null, ready: '[data-testid="profile-v2"]', expect: '[data-testid="v2p-count"][data-n]' },
      { name: 'profile-n1c-area', path: '/profile?open=area_m2', preset: 'N1c', ready: '[data-testid="v2p-body-area_m2"]', expect: '[data-testid="v2p-count"][data-n]' },
      { name: 'profile-must', path: '/profile?open=must', preset: 'N1c', ready: '[data-testid="v2p-body-must"]', actions: clickJs('[data-testid="v2p-edit-must"] button:nth-of-type(1)'), expect: '[data-testid="v2p-edit-must"] [aria-pressed="true"]' },
    ],
  },
  // DS4 지도 + 목록. 0곳 완화 제안은 프리셋 중 0곳인 것이 없어 이 표에 없음(시험·글 검사는 가상 자료로 봄)
  'ds4-list': {
    report: 'DS4_LIST.md',
    title: '새 리스트 `/list` — 지도 + 목록(DS4)',
    dir: 'ds4',
    scenes: [
      { name: 'list-first', path: '/list', preset: 'N1c', ready: LIST_READY, expect: '[data-testid="v2l-card"]', expectPath: '/list' },
      {
        name: 'list-selected',
        path: '/list',
        preset: 'N1c',
        ready: LIST_READY,
        actions: clickJs('[data-testid="v2l-card"]:nth-of-type(3) [role="button"]'),
        // DS14-A(D617): 데스크톱은 고른 카드 대신 단지 사이드바가 바로 열림
        expect: '[data-testid="v2l-selected-card"], [data-testid="v2-sidebar"]',
      },
      {
        name: 'list-why-open',
        path: '/list',
        preset: 'N1c',
        ready: LIST_READY,
        actions: [clickJs('[data-testid="v2l-card"]:nth-of-type(3) [role="button"]'), clickJs('[data-testid="v2l-why"] button')].join('\n;;\n'),
        // DS14-A(D617): 데스크톱은 고른 카드(왜 맞나요 접기 포함) 대신 단지 사이드바가 바로 열림
        expect: '[data-testid="v2l-why"] [aria-expanded="true"], [data-testid="v2-sidebar"]',
      },
      { name: 'list-excluded', path: '/list?view=excluded', preset: 'N1c', ready: LIST_READY, expect: '[data-testid="v2l-xrow"]' },
      // DS10 S5: 데스크톱 레이어 상자는 접힌 채 시작 — 같은 여는 동작
      { name: 'list-layers', path: '/list', preset: 'N1c', ready: LIST_READY, actions: OPEN_LAYERS, expect: '[data-testid="v2l-layers"]:not(:has([data-testid="v2l-layer-station"]))' },
      {
        name: 'list-lens',
        path: '/profile',
        preset: 'N1c',
        ready: '[data-testid="v2p-row-purpose"]',
        // DS10 S9(D537) 목적 고르기 → DS12-A(D585) `/profile` 첫 줄에서 원정 투자자 고르기
        actions: `(async () => { const h = document.querySelector('[data-testid="v2p-head-purpose"]'); if (!h) return false; if (h.getAttribute('aria-expanded') !== 'true') h.click(); await new Promise((r) => setTimeout(r, 200)); const o = document.querySelector('[data-testid="v2p-purpose-remote_investor"] button'); if (o) o.click(); return true; })()`,
        expect: '[data-testid="v2p-row-purpose"][data-purpose="remote_investor"]',
      },
    ],
  },
  // DS6 상세 · 담기 시트 · 찜 + P1 "모두 맞아요" 0곳(N1c 아파트 탭) — 빠른 검사(360·1280, 누름 칸 44px)
  'ds6-detail': {
    report: 'DS6_DETAIL.md',
    title: '새 상세 · 담기 시트 · 찜(DS6)',
    dir: 'ds6',
    widths: [360, 1280],
    touch: DS6_TOUCH,
    scenes: [
      // DS5-1 C(D450): "꼭 다 맞는 곳은 아직 없어요"는 맞는 단지(절반 이상)가 0곳일 때만 — N1c 아파트 탭은 이제 맞는 단지 구역이 보임
      { name: 'ds4-empty-match', path: '/list?type=apt', preset: 'N1c', ready: LIST_READY, expect: '[data-testid="v2l-good"], [data-testid="v2l-noall"] [data-testid="v2l-blocker"]' },
      // 모두 맞음(N2c 오피스텔 탭에 여러 곳) · 일부 맞음(가격은 앎) · 가격 모름 — 목록에서 골라 "자세히 보기"
      // DS5-1 C: 맞는 단지 구역의 첫 카드(판정한 조건의 절반 이상 맞음)
      { name: 'ds6-detail-ok', path: '/list?type=officetel', preset: 'N2c', ready: LIST_READY, actions: openDetailOf('[data-testid="v2l-good"] [data-testid="v2l-card"]'), expect: '[data-testid="v2-detail"][data-kind="item"] [data-testid="v2d-summary"]' },
      {
        name: 'ds6-detail-some',
        path: '/list?type=apt',
        preset: 'N2c',
        ready: LIST_READY,
        actions: openDetailOf('[data-testid="v2l-card"][data-group="known_fit"]:has([data-testid="v2-match"]:not([data-tone="all"]))'),
        expect: '[data-testid="v2-detail"][data-kind="item"] [data-testid="v2d-cmp"] [data-state="no"], [data-testid="v2-detail"][data-kind="item"] [data-testid="v2d-cmp"] [data-state="unknown"]',
      },
      { name: 'ds6-detail-noprice', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: openDetailOf('[data-testid="v2l-card"]:has([data-testid="v2-price-none"])'), expect: '[data-testid="v2-detail"][data-kind="item"] [data-testid="v2d-price-none"]' },
      // 직접 접속(주소에 c·d) — 지금 조건에서 빠진 단지도 열림
      { name: 'ds6-detail-direct', path: `/list?type=apt&c=${DS6_SOME}&d=1`, preset: 'N2c', ready: '[data-testid="v2-detail"]', expect: '[data-testid="v2d-price"]', noShot: true },
      {
        name: 'ds6-cart-empty',
        path: '/list?type=apt',
        preset: 'N2c',
        cart: [DS6_ALL],
        ready: LIST_READY,
        actions: [OPEN_CART, clickJs('[data-testid="v2c-remove"]')].join('\n;;\n'),
        expect: '[data-testid="v2c-empty"]',
      },
      { name: 'ds6-cart-1', path: '/list?type=apt', preset: 'N2c', cart: [DS6_ALL], ready: LIST_READY, actions: OPEN_CART, expect: '[data-testid="v2-cart-sheet"][data-count="1"]' },
      { name: 'ds6-cart-5', path: '/list?type=apt', preset: 'N2c', cart: DS6_CART5, ready: LIST_READY, actions: OPEN_CART, expect: '[data-testid="v2c-full"]' },
      { name: 'ds6-watch-empty', path: '/watch', preset: 'N2c', ready: '[data-testid="watch-v2"]', expect: '[data-testid="v2w-empty"]', expectPath: '/watch' },
      { name: 'ds6-watch-2', path: '/watch', preset: 'N2c', favorites: [DS6_ALL, DS6_SOME], ready: '[data-testid="v2w-card"]', expect: '[data-testid="v2w-heart"]', expectPath: '/watch' },
    ],
  },
  // DS7 확인 요청 → 결제 → 내 결과 → 요청 상세 → 보고서 + 남의 요청 + 옛 상세 넘김. 로그인이 필요한 장면은 검사 전용 가짜 세션(테스터)
  'ds7-request': {
    report: 'DS7_REQUEST.md',
    title: '새 확인 요청 · 결제 · 내 결과 · 요청 상세 · 보고서(DS7)',
    dir: 'ds7',
    widths: [360, 1280],
    touch: DS7_TOUCH,
    scenes: [
      { name: 'req-empty', path: '/check/new', preset: 'N2c', ready: '[data-testid="v2r-page"][data-state="empty"]', expect: '[data-testid="v2r-to-map"]' },
      { name: 'req-1', path: '/check/new', preset: 'N2c', cart: [DS6_ALL], ready: '[data-testid="v2r-page"][data-ready="req-1"]', expect: '[data-testid="v2r-row"]', expectPath: '/check/new' },
      { name: 'req-3', path: '/check/new', preset: 'N2c', cart: DS6_CART5.slice(0, 3), ready: '[data-testid="v2r-page"][data-ready="req-1"]', expect: '[data-testid="v2r-row"]:nth-of-type(3)' },
      {
        name: 'req-2-contact',
        path: '/check/new?step=2',
        preset: 'N2c',
        cart: [DS6_ALL],
        ready: '[data-testid="v2r-page"][data-ready="req-2"]',
        actions: [clickJs('[data-testid="v2r-cx-toggle"]'), setTextJs('[data-testid="v2r-memo"]', '010-1234-5678로 연락 주세요')].join('\n;;\n'),
        expect: '[data-testid="v2r-memo-contact"]',
      },
      { name: 'req-3-agree', path: '/check/new?step=3', preset: 'N2c', cart: [DS6_ALL], review: {}, ready: '[data-testid="v2r-page"][data-ready="req-3"]', expect: '[data-testid="v2r-consents"] input' },
      { name: 'pay-ready', path: '/pay/rv-req-submitted', preset: null, review: {}, ready: '[data-testid="v2p-page"][data-ready="pay-ready"]', expect: '[data-testid="v2p-amount"]' },
      { name: 'pay-busy', path: '/pay/rv-req-submitted', preset: null, review: { slowPay: true }, ready: '[data-testid="v2p-page"][data-ready="pay-ready"]', actions: clickJs('[data-testid="v2p-pay"]'), expect: '[data-testid="v2p-busy"]' },
      { name: 'pay-done', path: '/pay/rv-req-submitted', preset: null, review: {}, ready: '[data-testid="v2p-page"][data-ready="pay-ready"]', actions: clickJs('[data-testid="v2p-pay"]'), expect: '[data-testid="v2p-done"]' },
      { name: 'pay-fail', path: '/pay/fail?code=PAY_PROCESS_CANCELED&message=x', preset: null, review: {}, ready: '[data-testid="v2p-page"][data-ready="pay-fail"]', expect: '[data-testid="v2p-reason"]', expectPath: '/pay/fail' },
      { name: 'me-empty', path: '/me', preset: null, review: { fixture: 'empty' }, ready: '[data-testid="v2m-page"][data-ready="me"]', expect: '[data-testid="v2m-empty"]' },
      { name: 'me-2', path: '/me', preset: null, review: { fixture: 'two' }, ready: '[data-testid="v2m-page"][data-ready="me"]', expect: '[data-testid="v2m-request"]:nth-of-type(1)' },
      { name: 'request-submitted', path: '/me/requests/rv-req-submitted', preset: null, review: {}, ready: '[data-ready="me-request-submitted"]', expect: '[data-testid="v2q-pay"]' },
      { name: 'request-done', path: '/me/requests/rv-req-done', preset: null, review: {}, ready: '[data-ready="me-request-done"]', expect: '[data-testid="v2q-report-link"]' },
      { name: 'report', path: '/report/rv-req-done', preset: null, review: {}, ready: '[data-testid="v2rep-page"][data-ready="report"]', expect: '[data-testid="v2rep-item"]' },
      { name: 'request-others', path: '/me/requests/someone-elses-id', preset: null, review: {}, ready: '[data-testid="v2q-page"][data-state="missing"]', expect: '[data-testid="v2q-line"]' },
      { name: 'complex-redirect', path: '/complex/kapt-A13583507', preset: 'N2c', ready: '[data-testid="v2-detail"], [data-testid="v2-detail-missing"]', expectPath: '/list', noCopy: true },
    ],
  },
  // DS5-1 목록(단지별·동별·정렬·덜 맞는 구역) · 검색 · 지도 줌 11·13·16 · 상세(가격 있음·없음 · 정보 박스 · 구역 더보기 · 레이어 토글)
  'ds5-1': {
    report: 'DS5_1.md',
    title: '목록 가격·비율·동별·검색 · 멀리 본 지도 · 상세 정보 박스·구역(DS5-1)',
    dir: 'ds5-1',
    widths: [360, 1280],
    touch: DS51_TOUCH,
    scenes: [
      { name: 'list-cx', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, expect: '[data-testid="v2l-good"] [data-testid="v2-match"], [data-testid="v2l-noall"]' },
      { name: 'list-dong', path: '/list?type=apt&group=dong', preset: 'N2c', ready: LIST_READY, expect: '[data-testid="v2l-dong"] [data-testid="v2l-dong-map"]' },
      { name: 'list-sort-price', path: '/list?type=apt&sort=price_asc', preset: 'N2c', ready: LIST_READY, expect: '[data-testid="v2l-sort"]', noShot: true },
      // DS10 S2: 맞는/덜 맞는 구역 → 예산 묶음(접힌 "예산을 넘는 단지")
      { name: 'list-less-open', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: clickJs('[data-testid="v2l-over-toggle"]'), expect: '[data-testid="v2l-over"] [data-testid="v2l-card"]' },
      { name: 'search', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: setTextJs('[data-testid="v2l-search-input"]', '래미안'), expect: '[data-testid="v2l-search-row"]' },
      { name: 'search-outside', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: setTextJs('[data-testid="v2l-search-input"]', '은마'), expect: '[data-testid="v2l-search-row"]' },
      ...([11, 13, 16] as const).map((z) => ({ name: `map-z${z}`, path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: zoomTo(z), expect: `body[data-ds51-z="${z}"]` })),
      {
        name: 'detail-price',
        path: '/list?type=apt',
        preset: 'N2c',
        ready: LIST_READY,
        actions: openDetailOf('[data-testid="v2l-card"]:has([data-testid="v2-price-main"])'),
        expect: '[data-testid="v2-detail"]:has([data-testid="v2d-price-main"]):has([data-testid="v2d-box-info"])',
      },
      { name: 'detail-noprice', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: openDetailOf('[data-testid="v2l-card"]:has([data-testid="v2-price-none"])'), expect: '[data-testid="v2d-price-none"]' },
      {
        name: 'detail-zoning',
        path: '/list?type=apt',
        preset: 'N2c',
        parcel: 'ok',
        ready: LIST_READY,
        actions: [openDetailOf('[data-testid="v2l-card"]:has([data-testid="v2-price-main"])'), clickJs('[data-testid="v2d-zoning-open"]'), clickJs('[data-testid="v2d-zone"] .v2d-zone__more')].join('\n;;\n'),
        // 영현 님 예시 13개 → 정확히 5줄, 첫 줄 더보기 열림
        expect: '[data-testid="v2d-zones"]:has(> li:nth-child(5):last-child):has([data-more="body"]:not([hidden]))',
      },
      {
        name: 'detail-layers',
        path: '/list?type=apt',
        preset: 'N2c',
        ready: LIST_READY,
        actions: [openDetailOf('[data-testid="v2l-card"]:has([data-testid="v2-price-main"])'), clickJs('[data-testid="v2d-layer-school"]')].join('\n;;\n'),
        expect: '[data-testid="v2d-layer-school"][aria-pressed="true"]',
      },
    ],
  },
  // DS5-2 상세 가격 더 보기: 실거래 많음·적음·없음 · 그래프 기간·평수 칩 · 표 보기 · 전세·월세 있음·없음 · 평수 · 살 수 있나 3상태
  'ds5-2': {
    report: 'DS5_2.md',
    title: '상세 가격 흐름 · 전세·월세 · 평수 · 살 수 있나(DS5-2)',
    dir: 'ds5-2',
    widths: [360, 1280],
    touch: DS52_TOUCH,
    scenes: [
      { name: 'flow-many', path: ds52Path(DS52.many), preset: 'N2c', ready: DS52_FLOW, actions: clickJs(DS52_FLOW), expect: '[data-testid="v2d-flow"] ~ [data-more="body"] [data-testid="v2pf-svg"]' },
      {
        name: 'flow-chips',
        path: ds52Path(DS52.many),
        preset: 'N2c',
        ready: DS52_FLOW,
        actions: [clickJs(DS52_FLOW), clickJs('[data-testid="v2pf-period-y3"]'), clickJs('[data-testid="v2pf-band-all"]'), clickJs('[data-testid="v2pf-dot"]')].join('\n;;\n'),
        expect: '[data-testid="v2pf-period-y3"][aria-pressed="true"]',
      },
      { name: 'flow-table', path: ds52Path(DS52.many), preset: 'N2c', ready: DS52_FLOW, actions: [clickJs(DS52_FLOW), clickJs('[data-testid="v2pf-table-toggle"]')].join('\n;;\n'), expect: '[data-testid="v2pf-table"]' },
      { name: 'flow-few', path: ds52Path(DS52.few), preset: 'N2c', ready: DS52_FLOW, actions: [clickJs(DS52_FLOW), clickJs('[data-testid="v2pf-period-y3"]')].join('\n;;\n'), expect: '[data-testid="v2pf-list"]' },
      { name: 'flow-none', path: ds52Path(DS52.none), preset: 'N2c', ready: '[data-testid="v2d-afford"]', expect: '[data-testid="v2d-price-none"]' },
      { name: 'rent-open', path: ds52Path(DS52.many), preset: 'N2c', ready: '[data-testid="v2d-rent-open"]', actions: clickJs('[data-testid="v2d-rent-open"]'), expect: '[data-testid="v2d-rent-body"]' },
      { name: 'rent-none', path: ds52Path(DS52.norent), preset: 'N2c', ready: DS52_FLOW, expect: '[data-testid="v2d-price"]:not(:has([data-testid="v2d-rent"]))' },
      { name: 'area-open', path: ds52Path(DS52.many), preset: 'N2c', ready: '[data-testid="v2d-area-open"]', actions: clickJs('[data-testid="v2d-area-open"]'), expect: '[data-testid="v2d-area-line"]' },
      { name: 'afford-short', path: ds52Path(DS52.many), preset: 'N2c', ready: DS52_FLOW, expect: '[data-testid="v2d-afford"][data-kind="short"]' },
      { name: 'afford-ok', path: ds52Path(DS52.cheap, 'officetel'), preset: 'N2c', ready: '[data-testid="v2d-afford"]', expect: '[data-testid="v2d-afford"][data-kind="ok"]' },
      { name: 'afford-nocash', path: ds52Path(DS52.many), preset: 'N2c', dropFields: ['cash_band'], ready: '[data-testid="v2d-afford"]', expect: '[data-testid="v2d-afford"][data-kind="noCash"] [data-testid="v2d-afford-link"]' },
    ],
  },
  // DS5-3 가격 공백(카드·상세: 1~3년 전 거래 · 까닭 문장 셋) · 교통(역 둘·버스·자세히 2km 안 역) · 생활(다 있음·일부·없음) · 생활 레이어 줌 15·13
  'ds5-3': {
    report: 'DS5_3.md',
    title: '가격 공백 줄이기 · 교통·생활 직선거리(DS5-3)',
    dir: 'ds5-3',
    widths: [360, 1280],
    touch: DS53_TOUCH,
    scenes: [
      { name: 'card-old', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: revealCard('[data-testid="v2l-card"] [data-old="1"]', 'ds53Card'), expect: 'body[data-ds53-card="1"]' },
      { name: 'card-gap', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: revealCard('[data-testid="v2l-card"] [data-testid="v2-price-none"]', 'ds53Card'), expect: 'body[data-ds53-card="1"]' },
      { name: 'detail-old', path: ds52Path(DS53.old), preset: 'N2c', ready: '[data-testid="v2d-price"]', expect: '[data-testid="v2d-price-main"][data-old="1"]' },
      { name: 'gap-new', path: ds52Path(DS53.gapNew), preset: 'N2c', ready: '[data-testid="v2d-price"]', expect: '[data-testid="v2d-price-none"]' },
      { name: 'gap-nosale', path: ds52Path(DS53.gapNoSale), preset: 'N2c', ready: '[data-testid="v2d-price"]', expect: '[data-testid="v2d-price-none"]' },
      { name: 'gap-nodata', path: ds52Path(DS53.gapNoData), preset: 'N2c', ready: '[data-testid="v2d-price"]', expect: '[data-testid="v2d-price-none"]' },
      {
        name: 'transit-open',
        path: ds52Path(DS53.life),
        preset: 'N2c',
        ready: '[data-testid="v2d-box-transit"] [data-key="bus"]',
        actions: [clickJs('[data-testid="v2d-box-transit"] .v2d-linkbtn'), scrollTo('[data-testid="v2d-box-transit"]')].join('\n;;\n'),
        expect: '[data-testid="v2d-box-transit"] [data-key="near-2"]',
      },
      { name: 'life-full', path: ds52Path(DS53.life), preset: 'N2c', ready: '[data-testid="v2d-box-life"]', actions: scrollTo('[data-testid="v2d-box-life"]'), expect: '[data-testid="v2d-box-life"]:not(:has([data-none="1"]))' },
      {
        name: 'life-partial',
        path: ds52Path(DS53.life),
        preset: 'N2c',
        facts: 'life-partial',
        ready: '[data-testid="v2d-box-life"]',
        actions: scrollTo('[data-testid="v2d-box-life"]'),
        expect: '[data-testid="v2d-box-life"] [data-key="park"][data-none="1"]',
      },
      { name: 'life-none', path: ds52Path(DS53.noLoc), preset: 'N2c', ready: '[data-testid="v2d-area-open"]', expect: '[data-testid="v2-detail"]:not(:has([data-testid="v2d-box-life"]))' },
      { name: 'layers-z15', path: ds52Path(DS53.life), preset: 'N2c', ready: '[data-testid="v2d-layer-bus"]', actions: lifeLayersAt(15), expect: 'body[data-ds53-life="shown"]' },
      { name: 'layers-z13', path: ds52Path(DS53.life), preset: 'N2c', ready: '[data-testid="v2d-layer-bus"]', actions: lifeLayersAt(13), expect: 'body[data-ds53-life="hidden"]' },
    ],
  },
  // DS5-4 개발 계획(상세 박스: 이 단지 사업 · 근처만 · 없음 · 단계 확인 불가) · 카드 배지 · 지도 레이어 줌 12·15 · 구역 카드 · 위치를 새로 채운 단지
  'ds5-4': {
    report: 'DS5_4.md',
    title: '개발 계획 · 위치 점 채우기(DS5-4)',
    dir: 'ds5-4',
    widths: [360, 1280],
    touch: DS54_TOUCH,
    scenes: [
      {
        name: 'detail-self',
        path: ds52Path(DS54.self),
        preset: 'N2c',
        ready: '[data-testid="v2d-box-redev"]',
        actions: scrollTo('[data-testid="v2d-box-redev"]'),
        expect: '[data-testid="v2d-redev-self"][data-stage] [data-testid="v2d-redev-bar"]',
      },
      { name: 'detail-near', path: ds52Path(DS54.near), preset: 'N2c', ready: '[data-testid="v2d-box-redev"]', actions: scrollTo('[data-testid="v2d-box-redev"]'), expect: '[data-testid="v2d-redev-near"]' },
      { name: 'detail-none', path: ds52Path(DS54.none), preset: 'N2c', ready: '[data-testid="v2d-box-redev"]', actions: scrollTo('[data-testid="v2d-box-redev"]'), expect: '[data-testid="v2d-redev-empty"]' },
      {
        name: 'detail-unknown',
        path: ds52Path(DS54.self),
        preset: 'N2c',
        facts: 'redev-unknown',
        ready: '[data-testid="v2d-box-redev"]',
        actions: scrollTo('[data-testid="v2d-box-redev"]'),
        expect: '[data-testid="v2d-redev-self"]:not([data-stage])',
      },
      // DS10 S2(D529): 목록 카드는 세 줄이라 사업 배지는 고른 단지 카드·상세에 — N2c 목록 안 정비사업 단지(가격 모름 묶음)를 주소로 골라 고른 카드의 배지를 본다
      { name: 'card-badge', path: '/list?type=apt&c=kapt-A13527013', preset: 'N2c', ready: LIST_READY, expect: '[data-testid="v2l-selected-card"] [data-testid="v2-redev-badge"]' },
      { name: 'layer-z12', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2d-layer-subway"]', actions: redevLayerAt(12), expect: 'body[data-ds54-redev="shown"]' },
      { name: 'layer-z15', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2d-layer-subway"]', actions: redevLayerAt(15), expect: 'body[data-ds54-redev="labeled"]' },
      { name: 'zone-click', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2d-layer-subway"]', actions: redevZoneClick, expect: '.v2pp[role="dialog"]' },
      {
        name: 'filled',
        path: ds52Path(DS54.filled),
        preset: 'N2c',
        ready: '[data-testid="v2d-box-life"]',
        actions: [pinHas(), scrollTo('[data-testid="v2d-box-life"]')].join('\n;;\n'),
        expect: 'body[data-ds54-pin="1"] [data-testid="v2d-box-life"]',
      },
    ],
  },
  'ds5-5': {
    report: 'DS5_5.md',
    title: '근처 중개사무소 · 내 AI · 성남 쪽 생활 · 지도 점 없는 단지 · /pro 띠 · 상세 덩어리(DS5-5)',
    dir: 'ds5-5',
    widths: [360, 1280],
    touch: DS55_TOUCH,
    scenes: [
      { name: 'brokers-open', path: ds52Path(DS55.eunma), preset: 'N2c', ready: '[data-testid="v2d-brokers-open"]', actions: openBrokers(false), expect: '[data-testid="v2d-brokers-list"] [data-testid="v2d-broker-tel"]' },
      { name: 'brokers-more', path: ds52Path(DS55.eunma), preset: 'N2c', ready: '[data-testid="v2d-brokers-open"]', actions: openBrokers(true), expect: '[data-testid="v2d-brokers-more"][aria-expanded="true"]' },
      { name: 'ai-link', path: ds52Path(DS55.eunma), preset: 'N2c', ready: '[data-testid="v2d-price"]', actions: scrollDetailEnd, expect: 'body[data-ds55-end="1"] [data-testid="v2d-ai-link"]' },
      { name: 'seongnam-life', path: ds52Path(DS55.seongnam), preset: 'N2c', ready: '[data-testid="v2d-box-life"]', actions: scrollTo('[data-testid="v2d-box-life"]'), expect: '[data-testid="v2d-box-life"] [data-key="hospital"]' },
      { name: 'card-noloc', path: '/list?type=officetel', preset: 'N2c', ready: LIST_READY, actions: revealCard('[data-testid="v2l-card"][data-noloc="1"]', 'ds55Card'), expect: 'body[data-ds55-card="1"]' },
      // DS9 P0(D526): `/pro`를 되살림 — 띠·링크·누름 칸만 본다(새 디자인 화면이 아니라 글 검사는 하지 않음)
      { name: 'pro-banner', path: '/pro', preset: null, ready: '[data-testid="pro-banner"]', expect: '[data-testid="pro-banner-home"][href="/list"]', noCopy: true },
    ],
  },
  // DS10 S1(= DS9 R1): 줌 12 = 초록·파랑 점 + 동 유리 상자, 15·17 = 경계 + 같은 색 가격 글씨(아이콘 핀 레이어 없음 — tests/ds9/fit-map)
  'ds10-s1': {
    report: 'DS10_S1.md',
    title: '새 지도 색·멀리 보기(DS10 S1)',
    dir: 'ds10/S1',
    widths: [360, 1280],
    touch: DS51_TOUCH,
    scenes: ([12, 15, 17] as const).map((z) => ({ name: `map-z${z}`, path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: zoomTo(z), expect: `body[data-ds51-z="${z}"]` })),
  },
  // DS10 S2(= DS9 R2): 예산 묶음 · 카드 세 줄 · 동별 머리(경로 · 색 점 개수)
  'ds10-s2': {
    report: 'DS10_S2.md',
    title: '목록 예산 묶음·카드 세 줄·동별 머리(DS10 S2)',
    dir: 'ds10/S2',
    widths: [360, 1280],
    touch: DS51_TOUCH,
    scenes: [
      { name: 'list-groups', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, expect: '.v2l-grps[data-grouped="1"] [data-testid="v2l-good"] [data-compact="1"]' },
      { name: 'list-over-open', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: clickJs('[data-testid="v2l-over-toggle"]'), expect: '[data-testid="v2l-over"] [data-testid="v2l-card"]' },
      { name: 'list-dong', path: '/list?type=apt&group=dong', preset: 'N2c', ready: LIST_READY, expect: '[data-testid="v2l-dong"] [data-testid="v2l-dong-dots"]' },
    ],
  },
  // DS10 S5(D532): 레이어 패널 묶음(데스크톱은 접힌 상자를 펼침 · 좁은 창은 ≡ 시트) · 색 기준 '건물 나이' · 배경 지도 회색
  'ds10-s5': {
    report: 'DS10_S5.md',
    title: '레이어 패널·지도 버튼(DS10 S5)',
    dir: 'ds10/S5',
    widths: [360, 1280],
    touch: DS51_TOUCH,
    scenes: [
      { name: 'layers-open', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: OPEN_LAYERS, expect: ':is([data-testid="v2l-layerbox"], [data-testid="v2l-layer-sheet"]) [data-testid="v2l-lgroup-reg"] [data-testid="v2l-layer-zoning"]' },
      // 좁은 창 시트는 누른 뒤 그려지므로 잠깐 기다린 뒤 회색을 누른다
      { name: 'basemap-gray', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: `(async () => { ${OPEN_LAYERS}; await new Promise((r) => setTimeout(r, 400)); return ${clickJs('[data-testid="v2l-basemap-gray"]')}; })()`, expect: '[data-testid="v2l-basemap-gray"][aria-checked="true"]' },
      { name: 'color-age', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: `(async () => { ${clickJs('[data-testid="v2l-colormode-age"]')}; await new Promise((r) => setTimeout(r, 300)); const d = document.querySelector('[data-testid="v2l-fitlg"]'); if (d && !d.open) d.querySelector('summary').click(); return !!d; })()`, expect: '[data-testid="v2l-fitlg-box"]:has([data-testid="v2l-colormode-age"][aria-checked="true"]) [data-testid="v2l-age-rows"]' },
    ],
  },
  // DS10 S6(D534): 상세 원문 ↗(정비사업 · 허가구역 · 이 땅에 걸린 구역) + 지도 고시 구역(D10 개발행위허가 제한) 카드 → 원문 쪽 펼치기
  'ds10-s6': {
    report: 'DS10_S6.md',
    title: '고시 원문 링크·지도 고시 구역 카드(DS10 S6)',
    dir: 'ds10/S6',
    widths: [360, 1280],
    touch: DS54_TOUCH,
    scenes: [
      { name: 'detail-redev', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2d-box-redev"]', actions: scrollTo('[data-testid="v2d-redev-official"]'), expect: '[data-testid="v2d-redev-official"][href^="https://"][target="_blank"]' },
      { name: 'detail-permit', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2d-permit"]', actions: scrollTo('[data-testid="v2d-permit-official"]'), expect: '[data-testid="v2d-permit-official"][href*=".go.kr"]' },
      {
        name: 'detail-zoning',
        path: ds52Path(DS54.self),
        preset: 'N2c',
        parcel: 'ok',
        ready: '[data-testid="v2d-zoning-open"]',
        actions: [clickJs('[data-testid="v2d-zoning-open"]'), scrollTo('[data-testid="v2d-zoning-official"]')].join('\n;;\n'),
        expect: '[data-testid="v2d-zones"] ~ [data-testid="v2d-zoning-official"], [data-testid="v2d-zoning"] [data-testid="v2d-zoning-official"]',
      },
      { name: 'map-gosi-card', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2d-layer-subway"]', actions: GOSI_CARD_D10, expect: '[data-testid="v2l-gosi-card"] [data-testid="v2l-gosi-period"]' },
      { name: 'map-gosi-page', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2d-layer-subway"]', actions: `${GOSI_CARD_D10}\n;;\n(async () => { for (let i = 0; i < 20; i++) { const b = document.querySelector('[data-testid="v2l-gosi-preview"]'); if (b) { if (b.getAttribute('aria-expanded') !== 'true') b.click(); return true; } await new Promise((r) => setTimeout(r, 200)); } return false; })()`, expect: '[data-testid="v2l-gosi-preview"][aria-expanded="true"] ~ *, [data-testid="v2l-gosi-card"] img:not([hidden])' },
    ],
  },
  // DS10 보충 2(D538): 상세가 열린 채 지도 고시 구역을 누르면 카드가 상세 위(가려지지 않음)에 보임 — 좁은 창은 상세를 낮게 내림
  'ds10-s6fix': {
    report: 'DS10_S6_FIX.md',
    title: '상세가 열린 채 구역 카드 보이기(DS10 보충 2)',
    dir: 'ds10/S6-fix',
    widths: [360, 390, 1280],
    touch: DS54_TOUCH,
    scenes: [
      {
        name: 'detail-open-gosi-card',
        path: ds52Path(DS54.self),
        preset: 'N2c',
        ready: '[data-testid="v2d-layer-subway"]',
        actions: `${GOSI_CARD_D10}\n;;\n${ZONE_CARD_VISIBLE}`,
        expect: 'body[data-ds10-card-visible="1"] [data-testid="v2l-gosi-card"]',
      },
      {
        name: 'detail-open-gosi-page',
        path: ds52Path(DS54.self),
        preset: 'N2c',
        ready: '[data-testid="v2d-layer-subway"]',
        actions: `${GOSI_CARD_D10}\n;;\n(async () => { const b = document.querySelector('[data-testid="v2l-gosi-preview"]'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); await new Promise((r) => setTimeout(r, 600)); return true; })()\n;;\n${ZONE_CARD_VISIBLE}`,
        expect: 'body[data-ds10-card-visible="1"] [data-testid="v2l-gosi-card"]',
      },
      {
        name: 'detail-back-after-close',
        path: ds52Path(DS54.self),
        preset: 'N2c',
        ready: '[data-testid="v2d-layer-subway"]',
        actions: `${GOSI_CARD_D10}\n;;\n${clickJs('[data-testid="v2l-gosi-close"]')}\n;;\n(async () => { await new Promise((r) => setTimeout(r, 400)); return true; })()`,
        expect: 'body:not(:has([data-testid="v2l-gosi-card"])) [data-testid="v2-detail"]:not([data-low])',
      },
    ],
  },
  // DS10 S11(D540) 새 화면 처음 보이는 글자 수(첫 화면 안에 보이는 글 — 공백 뺀 글자) 전·후 표 — FIRST_TEXT_PHASE=before|after
  'ds10-s11': {
    report: 'DS10_S11.md',
    title: '새 화면 처음 보이는 글 줄이기(DS10 S11)',
    dir: 'ds10/S11',
    widths: [360, 1280],
    scenes: [
      { name: 'home', path: '/', preset: null, ready: '[data-testid="home-v2"]' },
      { name: 'login', path: '/login', preset: null, ready: '[data-testid="login-v2"][data-ready="login"]' },
      { name: 'start', path: '/start', preset: null, ready: '[data-testid="questions-v2"]' },
      { name: 'import', path: '/import', preset: null, ready: '[data-testid="import-paste-pane"]' },
      { name: 'profile', path: '/profile', preset: 'N2c', ready: '[data-testid="profile-v2"]' },
      { name: 'list', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY },
      // 보충 3 #1: 접힌 "색 기준" 상자도 제목은 지도 위 첫 화면에 늘 보임(창 안 + 그 자리 맨 위 요소가 제목) — 처음 보이는 글 셈 밖(noShot·측정 없음은 아님: 같은 화면)
      { name: 'list-colorlg', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: COLOR_LG_VISIBLE, expect: 'body[data-ds10-colorlg="1"]', noShot: true },
      { name: 'detail', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2d-price"]' },
      { name: 'watch', path: '/watch', preset: 'N2c', favorites: [DS6_ALL, DS6_SOME], ready: '[data-testid="v2w-card"]' },
      { name: 'check-new', path: '/check/new', preset: 'N2c', cart: DS6_CART5.slice(0, 3), ready: '[data-testid="v2r-page"][data-ready="req-1"]' },
      { name: 'me', path: '/me', preset: null, review: { fixture: 'two' }, ready: '[data-testid="v2m-page"][data-ready="me"]' },
      { name: 'report', path: '/report/rv-req-done', preset: null, review: {}, ready: '[data-testid="v2rep-page"][data-ready="report"]' },
    ],
  },
  // DS10 S10(D539) 상세 맨 아래 "이 단지를 내 AI에게 물어보기" — 질문 한 줄·id·목적·조건 이름(돈 제외) 복사(머리 없는 브라우저는 복사가 막히면 글 상자)
  'ds10-s10': {
    report: 'DS10_S10.md',
    title: '내 AI에게 물어보기 글(DS10 S10)',
    dir: 'ds10/S10',
    widths: [360, 1280],
    touch: DS54_TOUCH,
    scenes: [
      {
        name: 'detail-ask-ai',
        path: ds52Path(DS54.self),
        preset: 'N2c',
        ready: '[data-testid="v2d-box-redev"]',
        actions: `(async () => { for (let i = 0; i < 30; i++) { const b = document.querySelector('[data-testid="v2d-ai-link"]'); if (b) { b.scrollIntoView({ block: 'center' }); if (!document.querySelector('[data-testid="v2d-ai-status"]')) b.click(); await new Promise((r) => setTimeout(r, 400)); const t = document.querySelector('[data-testid="v2d-ai-text"]'); if (t) t.scrollIntoView({ block: 'center' }); return true; } await new Promise((r) => setTimeout(r, 200)); } return false; })()`,
        expect: '[data-testid="v2d-ai"] [data-testid="v2d-ai-status"]',
      },
    ],
  },
  'ds10-s7': {
    report: 'DS10_S7.md',
    title: '3D 건물(DS10 S7)',
    dir: 'ds10/S7',
    widths: [360, 1280],
    touch: DS51_TOUCH,
    scenes: [
      { name: '3d-z15-legend', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: bld3At(15, true), expect: 'body[data-ds10-bld3] [data-testid="list-map"][data-view="3d"] [data-testid="v2l-north"] ~ *, body[data-ds10-bld3] [data-testid="v2l-legend-3d"]' },
      { name: '3d-z17', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: bld3At(17), expect: 'body[data-ds10-bld3] [data-testid="list-map"][data-view="3d"]' },
      {
        name: 'back-2d',
        path: '/list?type=apt',
        preset: 'N2c',
        ready: LIST_READY,
        actions: `${bld3At(15)}\n;;\n(async () => { ${clickJs('[data-testid="v2l-view-2d"]')}; const m = window.__propediaListMap; for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 200)); if (m && !m.getLayer('bld3-cx') && m.getPitch() === 0) { document.body.dataset.ds10Flat = '1'; return true; } } return false; })()`,
        expect: 'body[data-ds10-flat] [data-testid="list-map"][data-view="2d"]',
      },
    ],
  },
  'ds10-s9': {
    report: 'DS10_S9.md',
    title: '목적별 기능(DS10 S9)',
    dir: 'ds10/S9',
    widths: [360, 1280],
    touch: DS51_TOUCH,
    scenes: [
      // DS12-A(D585) 목적 고르기는 `/profile` 첫 줄
      { name: 'purpose-pick', path: '/profile', preset: 'N2c', ready: '[data-testid="v2p-row-purpose"]', actions: clickJs('[data-testid="v2p-head-purpose"]'), expect: '[data-testid="v2p-purpose-pick"] [data-testid="v2p-purpose-first_home"]' },
      { name: 'types-large', path: '/list?type=apt&types=large', preset: 'N2c', ready: LIST_READY, actions: scrollTo('[data-testid="v2l-types"]'), expect: '[data-testid="v2l-type-large"][data-on="1"]' },
      { name: 'auction', path: '/list?type=apt&types=large,in_redev', preset: 'N2c', ready: LIST_READY, actions: scrollTo('[data-testid="v2l-auction"]'), expect: '[data-testid="v2l-auction"] [data-testid="v2l-auction-link"][href^="https://www.courtauction.go.kr"]' },
      {
        name: 'detail-mine',
        path: ds52Path(DS54.self),
        preset: 'N2c',
        // DS12-B B5(D593) "나에게 중요한 것"은 숨김 — 상세에 없음을 봄
        ready: '[data-testid="v2d-ai"]',
        expect: '[data-testid="v2-detail"]:not(:has([data-testid^="v2d-mine"], [data-testid="v2d-box-mine"]))',
      },
    ],
  },
  'ds10-s8': {
    report: 'DS10_S8.md',
    title: '미래 모습·조감도·배치도(DS10 S8)',
    dir: 'ds10/S8',
    widths: [360, 1280],
    touch: DS54_TOUCH,
    scenes: [
      { name: 'map-future-2d', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: futureAt(15, false), expect: 'body[data-ds10-fut] [data-testid="list-map"][data-future="1"] [data-testid="v2l-future-note"]' },
      { name: 'map-future-3d', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: futureAt(16, true), expect: 'body[data-ds10-fut] [data-testid="list-map"][data-future="1"][data-view="3d"]' },
      { name: 'detail-sources', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2d-box-redev"]', actions: `(async () => { for (let i = 0; i < 30; i++) { const a = document.querySelector('[data-testid="v2d-redev-official"]'); const box = document.querySelector('[data-testid="v2d-box-redev"]'); if (a && box && document.querySelector('[data-testid="v2d-redev-layout"], [data-testid="v2d-redev-gathering"]')) { a.scrollIntoView({ block: 'center' }); const groups = [...box.querySelectorAll('.v2d-redev__acts, [data-testid="v2d-redev-near"] > li')]; const dup = groups.some((g) => { const h = [...g.querySelectorAll('a[href]')].map((x) => x.href); return new Set(h).size !== h.length; }); if (!dup) document.body.dataset.ds10NoDup = '1'; return true; } await new Promise((r) => setTimeout(r, 200)); } return false; })()`, expect: 'body[data-ds10-no-dup="1"] [data-testid="v2d-redev-official"][href*=".go.kr"]' },
      { name: 'detail-open-future', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2d-box-redev"]', actions: `(async () => { for (let i = 0; i < 30; i++) { const b = document.querySelector('[data-testid="v2d-redev-future"]'); if (b) { b.click(); return true; } await new Promise((r) => setTimeout(r, 200)); } return false; })()`, expect: '[data-testid="list-map"][data-future="1"]' },
    ],
  },
  // DS10 S13(보충 3 #9) 전체 확인 장면 — 360·390·1280 × 홈·목록·상세·장바구니·찜·내 결과·가져오기·보고서·지도 줌 12·15·17·2D/3D·지금/미래 모습(전체 검사에 한 번)
  'ds10-s13': {
    report: 'DS10_S13.md',
    title: '전체 확인(DS10 S13)',
    dir: 'ds10/S13',
    widths: [360, 390, 1280],
    touch: DS51_TOUCH,
    scenes: [
      { name: 'home', path: '/', preset: null, ready: '[data-testid="home-v2"]', expectPath: '/' },
      { name: 'list', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, expect: '[data-testid="v2l-card"]' },
      { name: 'detail', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2d-price"]', expect: '[data-testid="v2d-price-main"], [data-testid="v2d-price-none"]' },
      { name: 'cart', path: '/list?type=apt', preset: 'N2c', cart: [DS6_ALL], ready: LIST_READY, actions: OPEN_CART, expect: '[data-testid="v2-cart-sheet"][data-count="1"]' },
      { name: 'watch', path: '/watch', preset: 'N2c', favorites: [DS6_ALL, DS6_SOME], ready: '[data-testid="v2w-card"]', expect: '[data-testid="v2w-heart"]', expectPath: '/watch' },
      { name: 'me', path: '/me', preset: null, review: { fixture: 'two' }, ready: '[data-testid="v2m-page"][data-ready="me"]', expect: '[data-testid="v2m-request"]' },
      { name: 'import', path: '/import', preset: null, ready: '[data-testid="import-paste-pane"]', expect: '[data-testid="import-paste-pane"]' },
      { name: 'report', path: '/report/rv-req-done', preset: null, review: {}, ready: '[data-testid="v2rep-page"][data-ready="report"]', expect: '[data-testid="v2rep-item"]' },
      ...([12, 15, 17] as const).map((z) => ({ name: `map-z${z}`, path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: zoomTo(z), expect: `body[data-ds51-z="${z}"]` })),
      { name: 'map-3d', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: bld3At(15), expect: 'body[data-ds10-bld3] [data-testid="list-map"][data-view="3d"]' },
      { name: 'map-future-2d', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: futureAt(15, false), expect: 'body[data-ds10-fut] [data-testid="list-map"][data-future="1"]' },
      { name: 'map-future-3d', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: futureAt(16, true), expect: 'body[data-ds10-fut] [data-testid="list-map"][data-future="1"][data-view="3d"]' },
    ],
  },
  // DS12-A 화면 틀 — 상단바 왼쪽 = 패널 왼쪽 · 단추 상자 위 = 패널 위 · 상단바 오른쪽 = 단추 상자 오른쪽(1px 이하), 상단바(좁은 창은 위쪽 둥근 단추 줄)와 단추 상자 겹침 없음,
  // 아파트/오피스텔 두 칸 같은 너비, 목적 줄, 시작 팝업(가짜 테스터 로그인 — 조건 없음 · 8일 전 방문)
  'ds12-a': {
    report: 'DS12_A.md',
    title: '화면 틀 정리(DS12-A)',
    dir: 'ds12/A',
    widths: [360, 390, 1280, 1440],
    touch: '.pb-topnav a, .pb-seg__item, .v2l-mpill, .v2-startpop button',
    scenes: [
      { name: 'list-frame', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: DS12A_FRAME, expect: 'body[data-ds12a="ok"]' },
      { name: 'list-toggle', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: DS12A_TOGGLE, expect: 'body[data-ds12a-seg="ok"]' },
      { name: 'profile-purpose', path: '/profile', preset: 'N2c', ready: '[data-testid="v2p-row-purpose"]', actions: clickJs('[data-testid="v2p-head-purpose"]'), expect: '[data-testid="v2p-purpose-pick"]' },
      // DS13 H2-4(D607) 홈에서는 시작 팝업을 띄우지 않아 '찜'(아래 탭 있는 화면, 조건 없음)에서
      { name: 'popup-start', path: '/watch', preset: null, startPopup: 'start', ready: '[data-testid="v2-startpop"]', expect: '[data-testid="v2-startpop"][data-kind="start"]' },
      { name: 'popup-confirm', path: '/list?type=apt', preset: 'N2c', startPopup: 'confirm', ready: '[data-testid="v2-startpop"]', expect: '[data-testid="v2-startpop"][data-kind="confirm"] [data-testid="v2-startpop-lines"] li' },
      { name: 'popup-nopopup', path: '/list?type=apt&nopopup=1', preset: 'N2c', startPopup: 'confirm', ready: LIST_READY, actions: `(async () => { await new Promise((r) => setTimeout(r, 800)); return !document.querySelector('[data-testid="v2-startpop"]'); })()`, expect: '[data-testid="list-v2"]', noShot: true },
    ],
  },
  // DS12-B 목록 세 묶음·5개씩 페이지·지도 클릭 → 그 쪽, 상세 비교 줄 펼치기·토지거래허가구역 줄, 담기 시트(이름 보통 굵기)
  'ds12-b': {
    report: 'DS12_B.md',
    title: '목록·상세 정리(DS12-B)',
    dir: 'ds12/B',
    widths: [360, 390, 1280],
    touch: '.v2l-grp__head, .v2l-pager__b, .v2d-trow__btn',
    scenes: [
      { name: 'list-groups', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, expect: '[data-testid="v2l-good"] [data-testid="v2l-card"]:nth-child(5)' },
      { name: 'list-expand', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: clickJs('[data-testid="v2l-over-toggle"]'), expect: '[data-testid="v2l-over-toggle"][aria-expanded="true"]' },
      { name: 'list-page2', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: clickJs('[data-testid="v2l-good-pager-p2"]'), expect: '[data-testid="v2l-good-pager-p2"][aria-current="page"]' },
      { name: 'list-mapclick', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: DS12B_MAPCLICK, expect: 'body[data-ds12b-map="ok"]' },
      {
        name: 'detail-rows',
        path: '/list?type=apt',
        preset: 'N2c',
        ready: LIST_READY,
        actions: [openDetailOf('[data-testid="v2l-good"] [data-testid="v2l-card"]'), `(async () => { for (let i = 0; i < 30 && !document.querySelector('[data-testid="v2d-ai"]'); i++) await new Promise((r) => setTimeout(r, 200)); return true; })()`, DS12B_CLOSED].join('\n;;\n'),
        expect: 'body[data-ds12b-closed="ok"] [data-testid="v2d-cmp"] [aria-expanded="false"]',
      },
      {
        name: 'detail-row-open',
        path: '/list?type=apt',
        preset: 'N2c',
        ready: LIST_READY,
        actions: [openDetailOf('[data-testid="v2l-good"] [data-testid="v2l-card"]'), clickJs('[data-testid="v2d-cmp"] > li:first-child > button'), `(async () => { await new Promise((r) => setTimeout(r, 500)); const b = document.querySelector('[data-testid="v2d-cmp"] > li:first-child'); const s = b && b.closest('.v2d-scroll'); if (s) s.scrollTop += b.getBoundingClientRect().top - s.getBoundingClientRect().top - 8; else if (b) b.scrollIntoView({ block: 'start' }); return true; })()`].join('\n;;\n'),
        expect: '[data-testid="v2d-cmp"] > li:first-child > button[aria-expanded="true"]',
      },
      {
        name: 'detail-permit',
        path: '/list?type=apt',
        preset: 'N2c',
        ready: LIST_READY,
        actions: [openDetailOf('[data-testid="v2l-good"] [data-testid="v2l-card"]'), clickJs('[data-testid="v2d-row-reg"]'), `(async () => { for (let i = 0; i < 30 && !document.querySelector('[data-testid="v2d-permit"]'); i++) await new Promise((r) => setTimeout(r, 200)); await new Promise((r) => setTimeout(r, 500)); const p = document.querySelector('[data-testid="v2d-row-reg"]'); const s = p && p.closest('.v2d-scroll'); if (s) s.scrollTop += p.getBoundingClientRect().top - s.getBoundingClientRect().top - 8; else if (p) p.scrollIntoView({ block: 'start' }); return true; })()`].join('\n;;\n'),
        expect: '[data-testid="v2d-row-reg"][aria-expanded="true"] [data-testid="v2d-row-reg-result"][data-tone="danger"]',
      },
      { name: 'cart', path: '/list?type=apt', preset: 'N2c', cart: [DS6_ALL, DS6_SOME], ready: LIST_READY, actions: OPEN_CART, expect: '[data-testid="v2-cart-sheet"][data-count="2"]' },
    ],
  },
  // DS12-C C0 카드 평수("전용" 없음 + 목록 위 한 줄)·상세 머리 평수 ⓘ·찜·담기 시트 평수·토지거래허가 원문 줄
  'ds12-c0': {
    report: 'DS12_C0.md',
    title: 'DS12-B 후속(DS12-C C0)',
    dir: 'ds12/C0',
    widths: [360, 1280],
    touch: '.v2l-grp__head, .v2d-trow__btn, .v2-help__btn',
    scenes: [
      { name: 'list', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, expect: '[data-testid="v2l-pyeong-note"] ~ * [data-testid="v2-card-area"], [data-testid="v2l-good"] [data-testid="v2-card-area"]' },
      {
        name: 'detail-head',
        path: '/list?type=apt',
        preset: 'N2c',
        ready: LIST_READY,
        actions: openDetailOf('[data-testid="v2l-good"] [data-testid="v2l-card"]'),
        expect: '[data-testid="v2d-area-range"] [data-testid="v2d-area-help"]',
      },
      {
        name: 'detail-permit',
        path: '/list?type=apt',
        preset: 'N2c',
        ready: LIST_READY,
        actions: [openDetailOf('[data-testid="v2l-good"] [data-testid="v2l-card"]'), clickJs('[data-testid="v2d-row-reg"]'), `(async () => { for (let i = 0; i < 30 && !document.querySelector('[data-testid="v2d-permit-official"]'); i++) await new Promise((r) => setTimeout(r, 200)); const p = document.querySelector('[data-testid="v2d-permit-doc-all"]'); const s = p && p.closest('.v2d-scroll'); if (s) s.scrollTop += p.getBoundingClientRect().top - s.getBoundingClientRect().top - 200; else if (p) p.scrollIntoView({ block: 'center' }); return true; })()`].join('\n;;\n'),
        expect: '[data-testid="v2d-permit-official"][href*="/1075072/"]',
      },
      { name: 'watch', path: '/watch', preset: 'N2c', favorites: [DS6_ALL, DS6_SOME], ready: '[data-testid="v2-card-area"]', expect: '[data-testid="v2-card-area"]' },
      { name: 'cart', path: '/list?type=apt', preset: 'N2c', cart: [DS6_ALL, DS6_SOME], ready: LIST_READY, actions: OPEN_CART, expect: '[data-testid="v2-cart-sheet"] [data-testid="v2c-area"]' },
    ],
  },
  // DS12-C C1(D598) 개발 계획 패널 — 세 입구(목록 개발 계획 보기 · 상세 개발 계획 줄 · 지도 구역)가 같은 패널, 숫자 있는 은마 · 숫자 없는 일원상록수, 좁은 창 시트 절반 → 전체
  'ds12-c1': {
    report: 'DS12_C1.md',
    title: '개발 계획 패널(DS12-C C1)',
    dir: 'ds12/C1',
    widths: [360, 390, 1280],
    touch: '.v2pp button, .v2pp a, .v2l-plan__open',
    scenes: [
      { name: 'list-plan-eunma', path: '/list?type=apt&group=plan', preset: 'N2c', ready: '[data-testid="v2l-plan-row"]', actions: planOpenByName('은마'), expect: '[data-testid="v2-plan-panel"][data-plan="oa22856-1007"] [data-testid="v2pp-num-floors"][data-known="1"]' },
      { name: 'list-plan-none', path: '/list?type=apt&group=plan', preset: 'N2c', ready: '[data-testid="v2l-plan-row"]', actions: planOpenByName('일원상록수'), expect: '[data-testid="v2-plan-panel"] [data-testid="v2pp-no-numbers"]' },
      { name: 'list-plan-history', path: '/list?type=apt&group=plan', preset: 'N2c', ready: '[data-testid="v2l-plan-row"]', actions: [planOpenByName('은마'), waitClickJs('[data-testid="v2pp-hist-more"]'), `(() => { const s = document.querySelector('[data-testid="v2pp-history"]'); if (s) s.scrollIntoView({ block: 'start' }); return true; })()`].join('\n;;\n'), expect: '[data-testid="v2pp-hist-more"][aria-expanded="true"]' },
      { name: 'detail-open', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2-detail"], [data-testid="v2d"]', actions: waitClickJs('[data-testid="v2d-redev-open"]'), expect: '[data-testid="v2-plan-panel"][data-plan="oa22856-1007"] [data-testid="v2pp-kind"]' },
      { name: 'map-open', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: C1_MAP_CLICK, expect: '[data-testid="v2-plan-panel"][data-plan="oa22856-1007"] [data-testid="v2pp-kind"]' },
      {
        name: 'sheet-full',
        path: '/list?type=apt&group=plan',
        preset: 'N2c',
        ready: '[data-testid="v2l-plan-row"]',
        actions: [planOpenByName('은마'), waitClickJs('[data-testid="v2pp-handle"]')].join('\n;;\n'),
        // 데스크톱은 손잡이가 없어 옆 칸 그대로
        expect: '[data-testid="v2-plan-panel"][data-full="1"], [data-testid="v2-plan-panel"].v2pp--desk',
      },
    ],
  },
  // DS12-C C2~C5(D599~D603) 지도 줌 범위 12·13.5·14.5·16 · 동 상자 설명·누름 · 줌 13 끌기 프레임 · 생활 아이콘·직선거리 · 레이어 패널(지금 모습 = DS12_C_PHASE=before로 옛 빌드에서)
  'ds12-c': {
    report: 'DS12_C.md',
    title: '지도 줌·동 상자·아이콘·레이어 패널(DS12-C C2~C5)',
    dir: process.env.DS12_C_PHASE === 'before' ? 'ds12/C/before' : 'ds12/C',
    widths: [360, 1280],
    touch: '.v2l-layers button, .v2l-layers summary, .v2l-basemaps button',
    scenes: [
      { name: 'z12', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: C_ZOOM_PROBE(12), expect: 'body[data-dsz="12"]:not([data-dsz-boxes="0"])[data-dsz-dots="0"][data-dsz-mid="0"]' },
      { name: 'z13_5', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: C_ZOOM_PROBE(13.5), expect: 'body[data-dsz="13.5"][data-dsz-boxes="0"][data-dsz-mid-bad="0"]:not([data-dsz-mid="0"])' },
      { name: 'z14_5', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: C_ZOOM_PROBE(14.5), expect: 'body[data-dsz="14.5"][data-dsz-boxes="0"][data-dsz-mid-bad="0"]:not([data-dsz-mid="0"])' },
      { name: 'z16', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: C_ZOOM_PROBE(16), expect: 'body[data-dsz="16"][data-dsz-boxes="0"][data-dsz-mid="0"]:not([data-dsz-near="0"])' },
      { name: 'dong-legend', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: C_DONG_HOVER, expect: '[data-testid="v2l-dbox-legend"]' },
      { name: 'dong-click', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: C_DONG_CLICK, expect: 'body[data-dsz-after="in"]', noShot: false },
      { name: 'pan-z13', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: C_PAN_FRAMES, expect: 'body[data-dsz-pan-p95]', noShot: true },
      { name: 'draw-z13', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: C_DRAW_Z13, expect: 'body[data-dsz-draw-z13]', noShot: true },
      { name: 'infra-z16', path: `/list?type=apt&c=${DS54.self}`, preset: 'N2c', ready: LIST_READY, actions: C_INFRA, expect: 'body:not([data-dsz-icons="0"]) [data-testid="v2l-fac-card"]' },
      { name: 'layers', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: C_LAYERS, expect: '[data-testid="v2l-lgroup-reg"]' },
      { name: 'basemaps', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: `(() => { const d = document.querySelector('[data-testid="v2l-basemapbox"]'); if (d) d.open = true; return !!d; })()`, expect: '[data-testid="v2l-basemapbox"][open] [data-testid="v2l-basemap-satellite"]' },
    ],
  },
  // DS10 S12 남은 PARITY 줄 — 새 레이어 3개·레이어 패널 더 보기·사업·고시 보기·시설 카드·상세 나라가 정한 가격·학원 구성·위치(빠른 확인만, 보충 3 #8)
  'ds10-s12': {
    report: 'DS10_S12.md',
    title: '남은 기능 옮기기(DS10 S12)',
    dir: 'ds10/S12',
    widths: [360, 1280],
    // 데스크톱 레이어 패널 버튼(34px — DS10 S5 그대로)은 이 절의 누름 칸 검사 밖
    // 미니 지도 안 지도 라이브러리 단추(확대·출처)는 A07 미니 지도 그대로라 밖
    touch: '.v2d button:not(.v2d-minimap *), .v2d a:not(.v2d-minimap *), .v2l-redev-card a, .v2l-redev-card button, .v2l-plan button',
    scenes: [
      { name: 'map-layers', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: S12_LAYERS, expect: 'body[data-ds12-layers="1"] [data-testid="v2l-layer-extras"]' },
      { name: 'list-plan', path: '/list?type=apt&group=plan', preset: 'N2c', ready: '[data-testid="v2l-plan-row"]', expect: '[data-testid="v2l-plan-row"] [data-role="name"]' },
      { name: 'map-facility', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, actions: S12_FACILITY, expect: 'body[data-ds12-fac-top="1"] [data-testid="v2l-fac-card"]' },
      { name: 'detail-official', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2d-box-official"]', actions: clickJs('[data-testid="v2d-land-open"]'), expect: '[data-testid="v2d-land-row"]' },
      { name: 'detail-academy-where', path: ds52Path(DS54.self), preset: 'N2c', ready: '[data-testid="v2d-academy-open"]', actions: [clickJs('[data-testid="v2d-academy-open"]'), clickJs('[data-testid="v2d-where-open"]')].join('\n;;\n'), expect: '[data-testid="v2d-academy-total"]' },
      // S12-4: 목록 위 `내 조건 n/m` 칩(D574) · 조건 도구 펼침(D570~D572) · 내 결과 설정·말 풀이(D568) · 연결 코드 꺼짐 한 줄(D573)
      // DS12-A(D585·D586) 지도 위 칩은 뺌 — 상단바 "조건 입력/수정"(데스크톱)·조건 알약(좁은 창)이 `/profile`로
      { name: 'list-condchip', path: '/list?type=apt', preset: 'N2c', ready: LIST_READY, expect: '.pb-topnav__start[href="/profile"], a.v2l-mpill[href="/profile"]' },
      {
        name: 'profile-tools',
        path: '/profile',
        preset: 'N2c',
        ready: '[data-testid="v2p-tools"]',
        actions: [clickJs('[data-testid="v2p-tools-fold"] > summary'), clickJs('[data-testid="v2p-history"] > summary'), clickJs('[data-testid="v2p-money-fold"] > summary')].join('\n;;\n'),
        expect: '[data-testid="v2p-max-price"]',
      },
      { name: 'me-tools', path: '/me', preset: 'N2c', ready: '[data-testid="v2m-tools"]', actions: [clickJs('[data-testid="v2m-settings"] > summary'), clickJs('[data-testid="v2m-glossary"] > summary')].join('\n;;\n'), expect: '[data-testid="v2m-glossary-row"]' },
      { name: 'import-code', path: '/import#connect', preset: 'N2c', ready: '[data-testid="import-connect-code-issue"]', actions: clickJs('[data-testid="import-connect-code-issue"]'), expect: '[data-testid="import-connect-code-off"], [data-testid="import-connect-code-num"]' },
    ],
  },
};
