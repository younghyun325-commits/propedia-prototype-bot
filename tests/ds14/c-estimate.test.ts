/**
 * DS14-C 추정가(C5) — 계산 규칙(순수)·결과 파일·말·판정 분리·MCP 밖.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { combine, estimateGroup, hasRecent, ymOf, type ComplexIn, type EstimateParams, type Pt } from '../../scripts/estimate-recent/compute';
import { loadParams } from '../../scripts/estimate-recent/build';
import { EST_COPY, eokBand, type EstCardFile, type EstFile } from '../../src/app/v2/list/estModel';
import { estTextOf } from '../../src/app/v2/list/useEstCard';
import { forbiddenIn } from '../../src/lib/wording';

const root = process.cwd();
const read = (p: string) => readFileSync(path.join(root, p), 'utf8');
const P: EstimateParams = loadParams(root).P;

const now = ymOf('2026-11');
const flatIdx = () => 100;
const pt = (ym: string, p: number, m2 = 84, direct = false): Pt => ({ ym: ymOf(ym), p, m2, direct });
const cx = (id: string, groups: Record<string, Pt[]>, pub: Record<string, number> = {}, bjd = '1168010600'): ComplexIn => ({
  cx: id,
  type: 'apt',
  bjd,
  groups: new Map(Object.entries(groups)),
  pub: new Map(Object.entries(pub)),
});

describe('합치는 규칙(C2)', () => {
  it('방법이 하나면 추정하지 않는다(방법 부족)', () => {
    expect(combine([{ id: 'M2', v: 200000, n: 3 }], P)).toMatchObject({ ok: false, reason: 'few' });
  });
  it('차이가 30%를 넘으면 추정하지 않는다', () => {
    expect(combine([{ id: 'M2', v: 100000, n: 3 }, { id: 'M4', v: 140000, n: 3 }], P)).toMatchObject({ ok: false, reason: 'spread' });
  });
  it('10%~30%면 경고, 값은 중앙값을 1,000만 원에서 반올림 · 범위는 최솟값~최댓값', () => {
    const r = combine([{ id: 'M2', v: 200400, n: 3 }, { id: 'M3', v: 230000, n: 2 }, { id: 'M4', v: 215600, n: 4 }], P);
    expect(r).toMatchObject({ ok: true, v: 216000, lo: 200000, hi: 230000, warn: true });
  });
  it('10% 안이면 경고 없음', () => {
    expect(combine([{ id: 'M2', v: 200000, n: 3 }, { id: 'M4', v: 205000, n: 3 }], P)).toMatchObject({ ok: true, warn: false });
  });
});

describe('대상·입력', () => {
  it('최근 3개월(자료 기준 달 포함) 거래가 있으면 추정 대상이 아니다', () => {
    expect(hasRecent([pt('2026-09', 200000)], now, P)).toBe(true);
    expect(hasRecent([pt('2026-08', 200000)], now, P)).toBe(false);
  });
  it('직거래는 입력에서 빠지고, M1·M2는 한 표라 같은 단지 거래만으로는 추정하지 않는다', () => {
    const c = cx('a', { '30': [pt('2026-05', 200000), pt('2026-03', 198000), pt('2026-06', 100000, 84, true)] });
    const r = estimateGroup(c, '30', [c], now, flatIdx, P);
    expect(r).toMatchObject({ ok: false, reason: 'few' });
    expect(r.methods.map((m) => m.id)).toEqual(['M2']);
  });
  it('같은 단지 다른 평형이 있으면 M3까지 두 방법으로 추정한다', () => {
    const c = cx('a', {
      '30': [pt('2026-05', 200000), pt('2026-03', 198000)],
      '40': [pt('2026-10', 260000, 110), pt('2026-04', 255000, 110)],
    });
    const r = estimateGroup(c, '30', [c], now, flatIdx, P);
    expect(r.ok).toBe(true);
    expect(r.methods.map((m) => m.id).sort()).toEqual(['M2', 'M3']);
  });
});

const est = JSON.parse(read('public/data/gangnam/complex-estimate.json')) as EstFile;
const card = JSON.parse(read('public/data/gangnam/complex-estimate-card.json')) as EstCardFile;
const master = JSON.parse(read('public/data/gangnam/complex-master.json')) as {
  data_as_of: { trades: string };
  complexes: { cx_id: string; type: string; summary: { trade_recent?: Record<string, { d: string }> } }[];
};

describe('결과 파일', () => {
  it('아파트만 켜져 있고(오피스텔은 되돌려 맞추기 기준 밖) 오피스텔 값이 없다', () => {
    expect(est.enabled).toEqual({ apt: true, officetel: false });
    const offi = new Set(master.complexes.filter((c) => c.type === 'officetel').map((c) => c.cx_id));
    expect(Object.keys(est.complexes).filter((k) => offi.has(k))).toEqual([]);
    expect(Object.keys(card.complexes).filter((k) => offi.has(k))).toEqual([]);
  });
  it('카드 추정가는 그 평형대에 최근 3개월 거래가 없을 때만 있다', () => {
    const asOf = ymOf(master.data_as_of.trades);
    const bad: string[] = [];
    for (const c of master.complexes)
      for (const b of Object.keys(card.complexes[c.cx_id] ?? {})) {
        const d = c.summary.trade_recent?.[b]?.d;
        if (d && ymOf(d) > asOf - P.recentMonths) bad.push(`${c.cx_id} ${b}`);
      }
    expect(bad).toEqual([]);
  });
  it('값이 있으면 방법이 2개 이상이고 범위 안이다', () => {
    for (const bands of Object.values(est.complexes))
      for (const e of Object.values(bands)) {
        if ('none' in e) continue;
        expect(e.m.length).toBeGreaterThanOrEqual(2);
        expect(e.lo).toBeLessThanOrEqual(e.v);
        expect(e.v).toBeLessThanOrEqual(e.hi);
        expect((e.hi - e.lo) / e.v).toBeLessThanOrEqual(P.dropSpread + 0.02);
      }
  });
  it('호 단위 공시가격·㎡당 공시가격 칸이 없다(H-67)', () => {
    const s = read('public/data/gangnam/complex-estimate.json') + read('public/data/gangnam/complex-estimate-card.json');
    // 칸 이름에 ㎡당·호 단위 값이 없다(방법 이름 '같은 동 공시가격 배율'은 글)
    expect(s).not.toMatch(/"(per_m2|perM2|unit_price|ho|units|pub|pub_price)"\s*:/);
  });
});

describe('말(C0·D638)', () => {
  it('늘 "추정"을 붙이고 시세·적정가·예상가·금지어를 쓰지 않는다', () => {
    expect(EST_COPY.big(253000)).toBe('추정 25억대');
    expect(eokBand(9500)).toBe('9천만 원대');
    const all = [EST_COPY.big(253000), EST_COPY.why, EST_COPY.few, EST_COPY.spread, EST_COPY.warn, EST_COPY.range('24억', '26억'), EST_COPY.count(3), EST_COPY.badge, ...Object.values(est.method_names)];
    for (const s of all) {
      expect(s).not.toMatch(/시세|적정가|예상가|추천|점수|순위|도보|걸어서|호재|수혜|기대|완공 예정/);
      expect(forbiddenIn(s)).toEqual([]);
    }
    const noComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const f of ['EstBox.tsx', 'estModel.ts', 'PriceCard.tsx']) expect(noComments(read(`src/app/v2/list/${f}`))).not.toMatch(/시세|적정가|예상가/);
  });
  it('estTextOf는 그 평형대 값만(없으면 고른 평형 순서, 그래도 없으면 null)', () => {
    const m = { a: { '30': '25억대', '40': '31억대' } };
    expect(estTextOf(m, 'a', '40', ['30'])).toBe('31억대');
    expect(estTextOf(m, 'a', undefined, ['20', '30'])).toBe('25억대');
    expect(estTextOf(m, 'a', '20', ['30'])).toBeNull();
    expect(estTextOf(null, 'a', '30', [])).toBeNull();
  });
});

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(f)) out.push(p);
  }
  return out;
}

describe('판정·MCP와 분리(D639)', () => {
  it('판정 엔진(listup·fit·색)과 서버·MCP 코드는 추정가를 읽지 않는다', () => {
    const files = [...walk('src/engine'), ...walk('src/mcp'), ...walk('src/domain'), ...walk('src/server'), 'src/app/v2/list/fitMapModel.ts', 'src/app/v2/list/listV2Model.ts'];
    const hit = files.filter((f) => /complex-estimate|estModel|useEstCard|estLoad|estimate-recent/.test(read(f)));
    expect(hit).toEqual([]);
  });
  it('MCP 묶음에 추정가 파일이 없고 묶음 버전 계산 자료에도 없다', () => {
    expect(read('api/_lib/mcpBundle.js')).not.toMatch(/complex-estimate/);
    expect(read('scripts/mcp/bundle.ts')).not.toMatch(/complex-estimate/);
  });
  it('마스터에 추정가 칸을 넣지 않았다(D641)', () => {
    expect(read('public/data/gangnam/complex-master.json')).not.toMatch(/estimate_recent|"est_recent"/);
  });
});
