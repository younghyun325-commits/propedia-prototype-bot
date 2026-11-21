/**
 * P20 C-5 자료 불러오기 실패. 화면마다 실제로 받는 자료 파일을 먼저 알아낸 뒤, 주요 파일을 하나씩 404·네트워크 오류·깨진 JSON으로 바꿔 렌더한다.
 * 화면이 하얗게 되지 않고(본문 글자가 남음, 라우트 오류 화면 아님) "자료를 불러오지 못했어요 + 어떤 자료 + 다시 시도"가 보여야 한다.
 * 다시 시도를 누르면(정상으로 돌린 뒤) 안내가 사라진다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { resetAllDataCaches } from '../src/data/resetData';
import { FLOW_ORDER, failing, installFetch, requested, type FailMode } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { applyPresetState, presetById } from '../src/dev/presets';
import { SCREENS, type ScreenId } from '../src/screens';
import { DATA_ERROR_TITLE, DATA_FILE_LABEL } from '../src/store/dataErrors';
import { ROUTE_ERROR_TITLE } from '../src/components/RouteError';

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

/** 검사할 자료(명세의 estimates·rent-compare·gosi·brokers·complex-education + 계산 바탕 파일) */
const TARGETS = [
  '/data/gangnam/estimates.json',
  '/data/gangnam/rent-compare.json',
  '/data/gangnam/gosi.json',
  '/data/gangnam/brokers.json',
  '/data/gangnam/complex-education.json',
  '/data/gangnam/complexes.json',
  '/data/gangnam/rent-ranges.json',
  '/data/rules.json',
  '/data/rates.json',
  '/data/products/mortgage.json',
];
const MODES: FailMode[] = ['404', 'network', 'broken'];

const settle = async (id: ScreenId) => {
  await waitFor(
    () => {
      const t = document.body.textContent ?? '';
      expect(t.length).toBeGreaterThan(50);
      expect(t).not.toMatch(/불러오는 중|화면을 불러오는 중이에요/);
      if (id === 'S13') expect(document.querySelector('[data-testid="dong-summary-panel"], [data-testid="data-error-banner"]')).not.toBeNull();
    },
    { timeout: 20_000, interval: 100 },
  );
};

async function renderAt(id: ScreenId) {
  resetAllDataCaches();
  localStorage.clear();
  applyPresetState(presetById('baseline').build());
  const router = createMemoryRouter(routes, { initialEntries: [SCREENS.find((s) => s.id === id)!.path] });
  render(<RouterProvider router={router} />);
  await settle(id);
}

describe('P20 C-5 자료 불러오기 실패', () => {
  for (const id of FLOW_ORDER)
    it(`${id}`, async () => {
      // 1) 정상 렌더로 이 화면이 받는 파일 알아내기
      requested.length = 0;
      await renderAt(id);
      const used = TARGETS.filter((t) => requested.some((r) => r.split('?')[0] === t));
      cleanup();
      // 2) 파일마다 실패 방식을 돌려 가며(파일 i → 방식 i mod 3, 첫 파일은 세 방식 모두)
      let checked = 0;
      for (const [i, file] of used.entries()) {
        const modes = i === 0 ? MODES : [MODES[i % 3]!];
        for (const mode of modes) {
          failing.clear();
          failing.set(file, mode);
          await renderAt(id);
          const t = document.body.textContent ?? '';
          const label = DATA_FILE_LABEL[file.replace('/data/', '')]!;
          expect(t, `${id} ${file} ${mode}: 라우트 오류 화면`).not.toContain(ROUTE_ERROR_TITLE);
          const banner = screen.queryByTestId('data-error-banner');
          expect(banner, `${id} ${file} ${mode}: 안내 없음`).not.toBeNull();
          expect(banner!.textContent).toContain(DATA_ERROR_TITLE);
          expect(banner!.textContent).toContain(label);
          expect(screen.getByTestId('data-error-retry').textContent).toBe('다시 시도');
          checked++;
          // 3) 정상으로 돌리고 다시 시도 → 안내가 사라진다(첫 파일·첫 방식만)
          if (i === 0 && mode === '404') {
            failing.clear();
            fireEvent.click(screen.getByTestId('data-error-retry'));
            await waitFor(() => expect(screen.queryByTestId('data-error-banner')).toBeNull(), { timeout: 20_000 });
          }
          cleanup();
        }
      }
      if (process.env.FAIL_DUMP) console.log(`[${id}] 받는 파일 ${used.length}개, 검사 ${checked}건: ${used.join(', ')}`);
      expect(checked).toBe(used.length ? used.length + 2 : 0);
    }, 300_000);
});
