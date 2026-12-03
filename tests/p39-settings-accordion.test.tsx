/**
 * P39 A-3 설정 '조달 가능한 금액 조회'·'기회비용 비교': 결과 숫자는 위 StatTile, 화면 안 설명 문단(단계 머리 설명·ⓘ 안내)은
 * 그 아래 접힌 "어떻게 계산했나요?" 안으로. 계산·숫자는 그대로(숨은 숫자 표식 NumMark가 옮기기 전 화면과 같음).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes, legacyRoutes } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { PRESETS, applyPresetState, presetById, type PresetId } from '../src/dev/presets';
import { getScreen, type ScreenId } from '../src/screens';
import { HOW_CALC_TITLE } from '../src/lib/settingsEmbed';

const dashRoutes = buildRoutes(false, false);

beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  installFetch();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const LOADING_RE = /불러오는 중|계산하는 중|불러오고 있어요/;
async function settle(scope: () => HTMLElement | null): Promise<void> {
  await waitFor(
    () => {
      const el = scope();
      expect(el).not.toBeNull();
      expect((el!.textContent ?? '').length).toBeGreaterThan(50);
      expect(el!.textContent).not.toMatch(LOADING_RE);
    },
    { timeout: 20_000, interval: 100 },
  );
  await new Promise((r) => setTimeout(r, 80));
}

/** 기본 상태에서 보이는 글자 수(공백 제외, hidden·sr-only 제외) — review:screens 글자 예산과 같은 셈 */
export function visibleChars(el: HTMLElement): number {
  const c = el.cloneNode(true) as HTMLElement;
  for (const h of [...c.querySelectorAll('[hidden], .sr-only, [aria-hidden="true"]')]) h.remove();
  return (c.textContent ?? '').replace(/\s+/g, '').length;
}

function marks(root: HTMLElement): string[] {
  return [...root.querySelectorAll<HTMLElement>('[data-lo]')]
    .filter((e) => e.dataset.key !== 'settings-max-purchase')
    .map((e) => `${e.getAttribute('data-testid')}|${e.dataset.key}|${e.dataset.lo}|${e.dataset.hi}`)
    .sort();
}

async function openSettings(preset: PresetId, id: ScreenId): Promise<HTMLElement> {
  resetAllDataCaches();
  applyPresetState(presetById(preset).build());
  const menu = id === 'S10' || id === 'S11' ? 'opportunity' : 'funding';
  const r = createMemoryRouter(dashRoutes, { initialEntries: [`/settings/${menu}?step=${id}`] });
  render(<RouterProvider router={r} />);
  await settle(() => document.querySelector('[data-testid="settings-embedded"]'));
  return document.querySelector<HTMLElement>('[data-testid="settings-embedded"]')!;
}

async function legacyMarks(preset: PresetId, id: ScreenId): Promise<string[]> {
  resetAllDataCaches();
  applyPresetState(presetById(preset).build());
  const r = createMemoryRouter(legacyRoutes, { initialEntries: [getScreen(id).path] });
  render(<RouterProvider router={r} />);
  await settle(() => document.querySelector('main'));
  const m = marks(document.querySelector('main')!);
  cleanup();
  return m;
}

describe('P39 A-3 설정 설명 접기', () => {
  it('조달: 결과 StatTile 위 · 설명은 "어떻게 계산했나요?" 안(기본 접힘), 펼치면 그대로 보임', async () => {
    const el = await openSettings('baseline', 'S09');
    expect(document.querySelector('[data-testid="settings-stat-assets"]')).not.toBeNull();
    const how = el.querySelector<HTMLElement>('[data-testid="settings-how-calc"]')!;
    expect(how).not.toBeNull();
    expect(how.dataset.open).toBe('0');
    expect(how.textContent).toContain(HOW_CALC_TITLE);
    const body = how.querySelector<HTMLElement>('[data-testid="settings-how-calc-body"]')!;
    expect(body.hidden).toBe(true);
    // 설명 문단(ⓘ 안내·단계 설명)은 접힌 본문 안으로 옮겨졌다
    expect(body.querySelectorAll('[data-embed-note]').length).toBeGreaterThan(0);
    const outside = [...el.querySelectorAll('[data-embed-note]')].filter((n) => !body.contains(n));
    expect(outside).toHaveLength(0);
    fireEvent.click(how.querySelector('button')!);
    expect(body.hidden).toBe(false);
    expect((body.textContent ?? '').length).toBeGreaterThan(10);
  });

  it('기회비용: 결과 StatTile(필요 연 상승률) 위 + "어떻게 계산했나요?"', async () => {
    const el = await openSettings('baseline', 'S11');
    await waitFor(() => expect(document.querySelector('[data-testid="settings-opportunity-summary"]')).not.toBeNull());
    expect(el.querySelector('[data-testid="settings-how-calc"]')).not.toBeNull();
  });

  it('기본 상태 글자 수(settings-content) 전 → 후를 남긴다', async () => {
    const out: string[] = [];
    for (const id of ['S09', 'S10', 'S11'] as const) {
      const el = await openSettings('baseline', id);
      const how = el.querySelector<HTMLElement>('[data-testid="settings-how-calc-body"]');
      const moved = how ? visibleChars(Object.assign(how.cloneNode(true) as HTMLElement, { hidden: false })) : 0;
      out.push(`${id} 후 ${visibleChars(el)} (접힌 설명 ${moved})`);
      cleanup();
    }
    console.info(`[P39 A-3 settings-content] ${out.join(' · ')}`);
    expect(out).toHaveLength(3);
  });
});

// 시나리오 4개 × S09·S10·S11 숨은 숫자 표식 대조는 tests/p38-settings가 같은 화면(설명을 접은 뒤)으로 그대로 돈다(같은 검사를 두 번 돌리지 않음).
// 여기서는 설명 접기가 바꿀 수 있는 곳(접힌 본문 안 표식 포함)만 시나리오 1로 한 번 더 본다.
describe('P39 A-3 숫자 표식 = 옮기기 전(시나리오 1)', () => {
  for (const id of ['S09', 'S11'] as const)
    it(`scenario1 ${id}`, async () => {
      const before = await legacyMarks('baseline', id);
      const el = await openSettings('baseline', id);
      expect(marks(el)).toEqual(before);
    });
  it('프리셋 4개가 있다(p38-settings가 모두 대조)', () => expect(PRESETS).toHaveLength(4));
});
