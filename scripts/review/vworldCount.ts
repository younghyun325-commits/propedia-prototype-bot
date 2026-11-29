/**
 * P63-2c §4 화면 검사(review:screens)·운영 캡처(capture:prod)가 브이월드로 보낸 요청 수(순수 함수).
 *
 * - 브라우저 직접: 브라우저 네트워크 이벤트(Network.requestWillBeSent)에서 호스트가 api.vworld.kr인 것만 — 배경 타일(/req/wmts)·WMS(/req/wms)·데이터(/req/data·/ned) 따로.
 *   실행기가 바꿔 끼운 응답(Fetch.fulfillRequest)도 이벤트는 나오므로, 실제로 나간 수 = 이벤트 수 − 바꿔 끼운 수.
 * - 서버 함수 경유: 같은 출처 /api/wms·/api/parcel-at 요청 수. 로컬 화면 검사는 실행기가 모두 바꿔 끼우고(미리보기 서버에는 함수가 없음 — 브이월드에 안 닿음),
 *   운영 캡처는 그대로 보내므로 서버가 브이월드를 부른다(WMS는 CDN 적중이면 안 부름, 필지 1건 = 연속지적도 1 + 토지 정보 3~5).
 */

export interface VworldCounter {
  /** 브라우저가 api.vworld.kr로 보내려 한 요청(이벤트 수) */
  browser: { tile: number; wms: number; data: number; other: number };
  /** 같은 출처 서버 함수 요청(이벤트 수) */
  relay: { wms: number; parcel: number };
  /** 실행기가 바꿔 끼운 응답 수(브이월드·서버 함수로 나가지 않음) */
  faked: { tile: number; wms: number; parcel: number };
}

export const newVworldCounter = (): VworldCounter => ({
  browser: { tile: 0, wms: 0, data: 0, other: 0 },
  relay: { wms: 0, parcel: 0 },
  faked: { tile: 0, wms: 0, parcel: 0 },
});

/** 요청 주소 하나를 센다(브이월드 직접 · 같은 출처 서버 함수 · 그 밖은 무시) */
export function countBrowserRequest(c: VworldCounter, url: string, origin: string): void {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return;
  }
  if (u.hostname === 'api.vworld.kr') {
    const p = u.pathname;
    if (p.startsWith('/req/wmts')) c.browser.tile++;
    else if (p.startsWith('/req/wms')) c.browser.wms++;
    else if (p.startsWith('/req/data') || p.startsWith('/ned/')) c.browser.data++;
    else c.browser.other++;
    return;
  }
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    return;
  }
  if (u.host !== host) return;
  if (u.pathname === '/api/wms') c.relay.wms++;
  else if (u.pathname === '/api/parcel-at') c.relay.parcel++;
}

export type VworldSnapshot = VworldCounter;
export const snapshotVworld = (c: VworldCounter): VworldSnapshot => ({
  browser: { ...c.browser },
  relay: { ...c.relay },
  faked: { ...c.faked },
});

export interface VworldStepRow {
  label: string;
  /** 브라우저가 브이월드로 실제 보낸 수(종류별, 바꿔 끼운 것 뺌) */
  direct: { tile: number; wms: number; data: number; other: number };
  /** 바꿔 끼운 응답 수(타일·WMS·필지) */
  faked: { tile: number; wms: number; parcel: number };
  /** 바꿔 끼우지 않고 서버 함수로 보낸 수(운영 캡처 — 서버가 브이월드를 부름) */
  relayReal: { wms: number; parcel: number };
  /** 이 장면: 브이월드를 실제로 부름 · 바꿔 끼운 응답만 · 브이월드 요청 없음 */
  kind: 'real' | 'faked' | 'none';
}

const sub = (a: number, b: number) => Math.max(0, a - b);

export function vworldStepRow(label: string, before: VworldSnapshot, after: VworldSnapshot): VworldStepRow {
  const d = (k: keyof VworldCounter['browser']) => after.browser[k] - before.browser[k];
  const f = (k: keyof VworldCounter['faked']) => after.faked[k] - before.faked[k];
  const faked = { tile: f('tile'), wms: f('wms'), parcel: f('parcel') };
  const direct = { tile: sub(d('tile'), faked.tile), wms: d('wms'), data: d('data'), other: d('other') };
  const relayReal = {
    wms: sub(after.relay.wms - before.relay.wms, faked.wms),
    parcel: sub(after.relay.parcel - before.relay.parcel, faked.parcel),
  };
  const real = direct.tile + direct.wms + direct.data + direct.other + relayReal.wms + relayReal.parcel;
  const fakedN = faked.tile + faked.wms + faked.parcel;
  return { label, direct, faked, relayReal, kind: real > 0 ? 'real' : fakedN > 0 ? 'faked' : 'none' };
}

export interface VworldTotals {
  steps: number;
  realSteps: number;
  fakedSteps: number;
  direct: { tile: number; wms: number; data: number; other: number };
  faked: { tile: number; wms: number; parcel: number };
  relayReal: { wms: number; parcel: number };
}

export function vworldTotals(rows: readonly VworldStepRow[]): VworldTotals {
  const t: VworldTotals = {
    steps: rows.length,
    realSteps: 0,
    fakedSteps: 0,
    direct: { tile: 0, wms: 0, data: 0, other: 0 },
    faked: { tile: 0, wms: 0, parcel: 0 },
    relayReal: { wms: 0, parcel: 0 },
  };
  for (const r of rows) {
    if (r.kind === 'real') t.realSteps++;
    if (r.kind === 'faked') t.fakedSteps++;
    for (const k of ['tile', 'wms', 'data', 'other'] as const) t.direct[k] += r.direct[k];
    for (const k of ['tile', 'wms', 'parcel'] as const) t.faked[k] += r.faked[k];
    t.relayReal.wms += r.relayReal.wms;
    t.relayReal.parcel += r.relayReal.parcel;
  }
  return t;
}

/** 필지 1건이 서버에서 브이월드를 부르는 수(api/_lib/vworld.ts: 연속지적도 1 + 토지이용계획 1 + 토지특성·개별공시지가 각 1~2) — 서버 메모리 캐시 적중이면 0 */
export const PARCEL_UPSTREAM_PER_LOOKUP = { min: 4, max: 6 } as const;

export function formatVworldTotals(t: VworldTotals, target: 'local' | 'remote'): string {
  const direct = t.direct.tile + t.direct.wms + t.direct.data + t.direct.other;
  const pMin = t.relayReal.parcel * PARCEL_UPSTREAM_PER_LOOKUP.min;
  const pMax = t.relayReal.parcel * PARCEL_UPSTREAM_PER_LOOKUP.max;
  const relay =
    t.relayReal.wms + t.relayReal.parcel
      ? ` · 서버 함수로 보낸 것 WMS ${t.relayReal.wms}장(CDN 적중이면 브이월드 0) · 필지 ${t.relayReal.parcel}건(브이월드 ${pMin}~${pMax}번)`
      : ' · 서버 함수로 보낸 것 0';
  return (
    `브이월드 요청(${target === 'remote' ? '운영 캡처' : '로컬 화면 검사'}): 브라우저 직접 ${direct}번(타일 ${t.direct.tile} · WMS ${t.direct.wms} · 데이터 ${t.direct.data} · 그 밖 ${t.direct.other})` +
    relay +
    ` · 바꿔 끼운 응답 타일 ${t.faked.tile} · WMS ${t.faked.wms} · 필지 ${t.faked.parcel}` +
    ` · 장면 ${t.steps}개 중 실제로 부름 ${t.realSteps} · 바꿔 끼움만 ${t.fakedSteps}`
  );
}
