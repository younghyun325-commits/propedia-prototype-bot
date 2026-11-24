/**
 * P20 C-1 화면 간 숫자 일치. 시나리오 1~3에서 S01~S17(+ S13은 즐겨찾기 1번 단지를 골라 카드가 보이게)을 렌더하고,
 * 숨은 표식(components/NumMark: est-range·funds·jeonse-median·jeonse-adjusted·wolse-range·loan-limit)의 같은 (종류, 열쇠) 값이 화면 사이에서 모두 같은지 본다.
 * 다르면 어느 화면 쌍인지 출력한다. 엔진이 다른 값을 내는 경우는 고치지 않고 KNOWN_DIFF에 이유와 함께 둔다(보고 대상).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { FLOW_ORDER, installFetch, renderReady } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { presetById, type PresetId } from '../src/dev/presets';
import type { ScreenId } from '../src/screens';
import { render } from '@testing-library/react';
import FitWhy from '../src/components/fit/FitWhy';
import { classifyAll } from '../src/engine/fit';
import { coverageList } from '../src/engine/fitCoverage';
import { profileFromSections } from '../src/engine/conditions/profile';
import { countDataOf } from './helpers/p31Data';
import type { AnalysisSections } from '../src/store/analysis';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

beforeEach(() => {
  installFetch();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const KINDS = ['est-range', 'funds', 'jeonse-median', 'jeonse-adjusted', 'wolse-range', 'loan-limit'] as const;

/** 같은 열쇠인데 뜻이 달라 값이 다른 것이 정상인 경우(종류|열쇠 앞부분 → 이유). 여기 있는 것은 보고 대상 */
export const KNOWN_DIFF: Record<string, string> = {};

interface Seen {
  screen: string;
  lo: string;
  hi: string;
}

async function collect(p: PresetId): Promise<Map<string, Seen[]>> {
  const out = new Map<string, Seen[]>();
  const st = presetById(p).build();
  const fav = st.favorites[0];
  const dongName = fav
    ? (JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/gangnam/complexes.json'), 'utf8')) as { complexes: { bjd_code: string; dong_name: string }[] }).complexes.find(
        (c) => c.bjd_code === fav.bjd_code,
      )?.dong_name
    : undefined;
  /** S12에서 즐겨찾기 1번 단지의 동을 펼친다(단지 목록의 추정 범위·전세 중앙값·필요한 내 돈이 보이게) */
  const expandDong = async () => {
    const btn = [...document.querySelectorAll<HTMLButtonElement>('[data-testid="regions-cards"] button[aria-expanded]')].find(
      (b) => b.textContent?.trim() === dongName,
    );
    if (!btn) return;
    fireEvent.click(btn);
    await waitFor(() => expect(btn.getAttribute('aria-expanded')).toBe('true'));
  };
  const runs: { id: ScreenId; label: string; search?: string; act?: () => Promise<void> }[] = [
    ...FLOW_ORDER.map((id) => ({ id, label: id })),
    ...(fav && fav.kind !== 'parcel'
      ? [
          { id: 'S13' as ScreenId, label: 'S13(카드)', search: `?bjd=${fav.bjd_code}&sel=cx:${encodeURIComponent(fav.id)}` },
          { id: 'S12' as ScreenId, label: 'S12(동 펼침)', act: expandDong },
        ]
      : []),
  ];
  for (const r of runs) {
    await renderReady(p, r.id, undefined, r.search ?? '');
    if (r.act) await r.act();
    for (const kind of KINDS)
      for (const el of document.querySelectorAll<HTMLElement>(`[data-testid="${kind}"]`)) {
        const k = `${kind}|${el.dataset.key}`;
        out.set(k, [...(out.get(k) ?? []), { screen: r.label, lo: el.dataset.lo!, hi: el.dataset.hi! }]);
      }
    cleanup();
  }
  return out;
}

export function mismatches(m: Map<string, Seen[]>): string[] {
  const bad: string[] = [];
  for (const [k, list] of m) {
    if (Object.keys(KNOWN_DIFF).some((x) => k.startsWith(x))) continue;
    const first = list[0]!;
    for (const s of list.slice(1))
      if (s.lo !== first.lo || s.hi !== first.hi)
        bad.push(`${k}: ${first.screen} ${first.lo}~${first.hi} ≠ ${s.screen} ${s.lo}~${s.hi}`);
  }
  return bad;
}

describe('P20 C-1 화면 간 숫자 일치', () => {
  for (const p of ['baseline', 'hanyang7_jeonse', 'officetel_wolse'] as const)
    it(`${p}`, async () => {
      const m = await collect(p);
      // 표식이 실제로 여러 화면에 걸쳐 모였는지(검사가 비어 있지 않은지)
      const multi = [...m.values()].filter((l) => new Set(l.map((x) => x.screen)).size > 1);
      expect(multi.length, [...m.keys()].join(', ')).toBeGreaterThan(0);
      const bad = mismatches(m);
      if (process.env.CROSS_DUMP) console.log(`[${p}] 표식 ${m.size}개\n${[...m].map(([k, l]) => `${k}: ${l.map((x) => `${x.screen}=${x.lo}~${x.hi}`).join(' ')}`).join('\n')}`);
      expect(bad, bad.join('\n')).toEqual([]);
    }, 300_000);
});

/** P31 칩의 최대 매입가 = S09 최대 시세, 칩의 개수(동별) = S13 '이 동' 탭 */
describe('P31 조건 칩 숫자 = 다른 화면', () => {
  const chipText = async (key: string) => {
    const el = await waitFor(() => {
      const e = document.querySelector<HTMLElement>(`[data-testid="condition-chip-row"] [data-testid="condition-chip-${key}"]`);
      expect(e).not.toBeNull();
      return e!;
    }, { timeout: 15000 });
    return el;
  };
  it('baseline: 칩 최대 매입가 = S09 최대 시세', async () => {
    await renderReady('baseline', 'S09');
    const s09 = document.querySelector('[data-testid="max-selected"]')!.textContent!.trim();
    cleanup();
    await renderReady('baseline', 'S12');
    const chip = await chipText('price.limit');
    await waitFor(() => expect(chip.textContent).toContain(s09), { timeout: 15000 });
  }, 120_000);

  for (const p of ['baseline', 'hanyang7_jeonse', 'officetel_wolse', 'boundary'] as const)
    it(`${p}: 칩 초록(이 동) = S13 '이 동' 초록 ≤ '가격·교육 조건은 맞는' 수(P32 B-5)`, async () => {
      await renderReady(p, 'S13');
      if (p === 'boundary') {
        // 보유 자산 0 → 가격 기준이 없어 칩도 '이 동' 탭도 판정하지 않는다
        await waitFor(() => expect(document.querySelector('[data-testid="condition-count"]')?.textContent).toContain('가격 기준이 정해지면'), { timeout: 20000 });
        expect(document.querySelector('[data-testid="dong-matches"]')!.textContent).toContain('판정 없음');
        return;
      }
      const count = await waitFor(() => {
        const e = document.querySelector<HTMLElement>('[data-testid="condition-count"][data-by-dong]');
        expect(e).not.toBeNull();
        return e!;
      }, { timeout: 20000 });
      const byDong = JSON.parse(count.dataset.byDong!) as Record<string, number>;
      const bjd = useAppLayer.getState().bjd!;
      const tab = [...document.querySelectorAll('[data-testid="dong-matches"]')].reduce((a, e) => a + (Number(/(\d+)곳/.exec(e.textContent ?? '')?.[1]) || 0), 0);
      // 초록(단지 조건 비교)은 '가격(추정 중심)·교육 조건은 맞는' 단지의 부분집합 — 범위 전체·등급·규제까지 본다
      const green = await waitFor(() => {
        const e = document.querySelector<HTMLElement>('[data-testid="dong-fit-green"]');
        expect(e).not.toBeNull();
        return Number(e!.dataset.count);
      }, { timeout: 20000 });
      expect(byDong[bjd] ?? 0).toBe(green);
      expect(green).toBeLessThanOrEqual(tab);
    }, 120_000);
});

/** P47 B-3 조건 맞춤순 줄 "맞음 a/b" = 같은 단지 "왜 이 색이에요?" 조건 줄(가격·평형대·선호 + 집 종류)에서 센 수 — 단지 5곳 */
describe('P47 조건 맞춤순 = 왜 이 색이에요?', () => {
  it('시나리오 1 + 역 가까움·신축·대단지: 단지 5곳', () => {
    const s0 = presetById('baseline').build().sections;
    const s = { ...s0, conditions: { ...s0.conditions, preferences: ['station_near', 'new_5y', 'large_complex'] } } as AnalysisSections;
    const all = classifyAll(profileFromSections(s, { now: '2026-11-24T00:00:00.000Z', batchId: 'x' }), countDataOf(s)).value;
    const list = coverageList(all);
    const picks = [0, 1, Math.floor(list.length / 2), list.length - 2, list.length - 1].map((i) => list[i]!);
    for (const row of picks) {
      render(<FitWhy result={all.byId[row.complexId]!} trace={null} />);
      const lis = [...document.querySelectorAll<HTMLElement>('[data-testid="fit-item"]')];
      const noBudget = lis.some((li) => li.dataset.key === 'budget');
      const counted = lis.filter((li) => li.dataset.key === 'band' || li.dataset.key!.startsWith('pref.') || (li.dataset.key === 'price' && !noBudget));
      const met = 1 + counted.filter((li) => li.dataset.verdict === 'pass').length;
      const judged = 1 + counted.filter((li) => li.dataset.verdict !== 'unknown').length;
      expect(met, row.name).toBe(row.met);
      expect(judged, row.name).toBe(row.total);
      cleanup();
    }
  }, 120_000);
});
