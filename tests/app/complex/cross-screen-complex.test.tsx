/**
 * A07-1 B-5 화면 간 숫자 일치(카드 = 상세 = `/pro` 인스펙터): 프리셋 N2c 리스트 위 10곳 + 무작위 20곳(시드 고정).
 *  - 추정 범위: 카드·상세가 쓰는 마스터 요약(est low·high)과 `/pro` 인스펙터가 쓰는 estimates.json(low_man·high_man)이 같고, 같은 표기 함수(formatRange)로 같은 글
 *  - 세대수: 마스터 = `/pro` complexes.json(K-apt) households · 준공: 마스터 approved_year = `/pro` complex-buildings.json approvedYear
 *  - 공시가격: 카드(마스터 pubprice_median_main) = 상세(사실 pub_price.{호 수 많은 평형대})
 * 그리고 상세 화면을 실제로 그려 카드와 같은 숨은 표식(est-range)·세대수 글을 낸다(표본 2곳).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor } from '@testing-library/react';
import { loadListupData } from '../../../scripts/listup/loadData';
import { listupPresets } from '../../../scripts/listup/presets';
import { listupRun } from '../../../src/engine/listup/run';
import { formatRange } from '../../../src/lib/estimateView';
import { formatEokApprox } from '../../../src/lib/money';
import { pubRows } from '../../../src/app/complex/complexView';
import type { Fact } from '../../../src/engine/facts/types';
import { openList, ready, seed } from '../listup/listHarness';
import { SAMPLE } from './samples';

vi.setConfig({ testTimeout: 60_000 });
afterEach(() => cleanup());
const ROOT = path.resolve(__dirname, '..', '..', '..');
const read = <T,>(...p: string[]) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', ...p), 'utf8')) as T;
const data = loadListupData(ROOT);
const est = read<{ rows: { complex_id: string; area_band: string; low_man: number | null; high_man: number | null }[] }>('gangnam', 'estimates.json').rows;
const offEst = read<{ rows: { complex_id: string; area_band: string; low_man: number | null; high_man: number | null }[] }>('gangnam', 'officetel-estimates.json').rows;
const kapt = new Map(read<{ complexes: { complex_id: string; households: number | null }[] }>('gangnam', 'complexes.json').complexes.map((c) => [c.complex_id, c.households]));
const bld = new Map(read<{ complexes: { complexId: string; approvedYear: number | null }[] }>('gangnam', 'complex-buildings.json').complexes.map((c) => [c.complexId, c.approvedYear]));
const facts = (u: string) => read<{ facts: Fact[] }>('gangnam', 'complex-facts', `${u}.json`).facts;

/** 시드 고정 고르기(mulberry32) */
function pickRandom<T>(xs: readonly T[], n: number, seed = 7): T[] {
  let a = seed;
  const rnd = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pool = [...xs];
  const out: T[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]!);
  return out;
}

const n2c = listupPresets(ROOT).find((p) => p.id === 'N2c')!;
const top10 = listupRun(n2c.profile, data, { today: data.master.built_at }).items.slice(0, 10).map((x) => x.cx_id);
const rest = data.master.complexes.filter((r) => !top10.includes(r.cx_id) && !r.retired).map((r) => r.cx_id);
const SAMPLE30 = [...top10, ...pickRandom(rest, 20)];

describe('A07-1 화면 간 숫자 일치 30곳', () => {
  it('표본은 30곳', () => expect(new Set(SAMPLE30).size).toBe(30));
  for (const cx of SAMPLE30)
    it(cx, () => {
      const r = data.master.complexes.find((x) => x.cx_id === cx)!;
      // 추정 범위
      for (const [band, e] of Object.entries(r.summary.est ?? {})) {
        if (e.low == null || e.high == null) continue;
        const pro = (r.type === 'apt' ? est : offEst).find((x) => x.complex_id === cx && x.area_band === (band === '40p' ? '40+' : band));
        expect(pro, `${cx} ${band} /pro 추정 행`).toBeTruthy();
        expect(formatRange(pro!.low_man!, pro!.high_man!)).toBe(formatRange(e.low, e.high));
      }
      // 세대수·준공(아파트는 K-apt 단지 목록·건물 나이 자료에 있을 때)
      if (r.type === 'apt' && kapt.has(cx)) expect(r.households).toBe(kapt.get(cx) ?? null);
      if (bld.has(cx)) expect(r.approved_year).toBe(bld.get(cx) ?? null);
      // 공시가격: 카드 = 상세(호 수 가장 많은 평형대 중앙값)
      const rows = pubRows(facts(r.url_id), ['10', '20', '30', '40p', 'O1', 'O2', 'O3', 'O4']).filter((x) => x.won != null);
      const main = [...rows].sort((a, b) => (b.n ?? 0) - (a.n ?? 0))[0];
      if (r.summary.pubprice_median_main != null) expect(formatEokApprox(main!.won! / 10_000)).toBe(formatEokApprox(r.summary.pubprice_median_main / 10_000));
    });
});

describe('A07-1 그려 보기: 카드와 상세가 같은 표식·글', () => {
  for (const id of [SAMPLE.jagok, SAMPLE.officetel])
    it(id, async () => {
      seed('N2c');
      const cx = data.master.complexes.find((x) => x.url_id === id)!;
      const { r } = openList(`/list?more1=20&open=1&more2=20${cx.type === 'officetel' ? '&type=officetel' : ''}`);
      await ready();
      const card = await waitFor(() => {
        const c = screen.getAllByTestId('complex-card').find((x) => x.getAttribute('data-cx') === cx.cx_id);
        if (!c) throw new Error('카드 없음');
        return c;
      });
      const cardMark = card.querySelector('[data-testid="est-range"]');
      const cardHh = card.querySelector('[data-testid="card-households"]')!.textContent;
      await r.navigate(`/complex/${id}`);
      await screen.findByTestId('complex-page', {}, { timeout: 20_000 });
      expect(screen.getByTestId('complex-households').textContent).toBe(cardHh);
      if (cardMark) {
        const k = cardMark.getAttribute('data-key');
        await r.navigate(`/complex/${id}?area=${k!.split('|')[1]!.replace('+', 'p')}`);
        await waitFor(() => expect(screen.getByTestId('complex-sec-price').querySelector(`[data-testid="est-range"][data-key="${k}"]`)).toBeTruthy());
        const m = screen.getByTestId('complex-sec-price').querySelector(`[data-testid="est-range"][data-key="${k}"]`)!;
        expect([m.getAttribute('data-lo'), m.getAttribute('data-hi')]).toEqual([cardMark.getAttribute('data-lo'), cardMark.getAttribute('data-hi')]);
      }
    });
});
