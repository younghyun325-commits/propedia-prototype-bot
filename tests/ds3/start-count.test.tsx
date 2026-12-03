/**
 * DS3-3·DS3-5 "지금 맞는 단지 N곳" = 리스트업 엔진 결과(실제 public/data — tests/helpers/smokeHarness installFetch), 답하면 200ms 뒤 다시 셈,
 * 요청은 같은 출처 /data/ 정적 파일뿐이고 주소에 조건 값이 실리지 않음(D402). 자료 로더 캐시를 다른 시험과 나누려고 파일을 따로 둔다.
 */
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../src/router';
import { useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';
import { setUiForce } from '../../src/ui/uiV2';
import { plain } from '../../src/copy/plain';
import { currentIntakeView } from '../../src/lib/intakeStore';
import { LIVE_COUNT_DEBOUNCE_MS } from '../../src/app/v2/useLiveCount';
import { listupRun } from '../../src/engine/listup/run';
import { loadListupData } from '../../scripts/listup/loadData';
import { installFetch } from '../helpers/smokeHarness';

const S = plain.start;
const ROOT = path.resolve(__dirname, '../..');
const data = loadListupData(ROOT);
const engineN = () => listupRun({ fields: currentIntakeView(), money: null }, data, { enable: [] }).counts.items;
const chip = (group: string, label: string) => within(screen.getByTestId(group)).getByRole('button', { name: label });

beforeAll(() => {
  setUiForce(null);
  installFetch();
});
beforeEach(() => {
  cleanup();
  clearAllState();
  useAnalysisStore.setState({ profile: null, profileHistory: [] });
});
afterAll(() => {
  cleanup();
  vi.unstubAllGlobals();
  setUiForce('v1');
});

function openAt(entry: string) {
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [entry] });
  render(<RouterProvider router={r} />);
  return r;
}
const nOf = (testId: string) => screen.getByTestId(testId).getAttribute('data-n');

describe('지금 맞는 단지 N곳(D402)', () => {
  it('/start: 엔진 결과와 같음 · 답을 바꾸면 200ms 뒤 다시 셈 · 요청은 /data/ 정적 파일뿐', async () => {
    const spy = vi.spyOn(globalThis, 'fetch');
    openAt('/start');
    fireEvent.click(chip('v2q-use', S.use.live));
    await waitFor(() => expect(nOf('live-count')).toBe(String(engineN())), { timeout: 15_000 });
    fireEvent.click(chip('v2q-use', S.use.rent));
    await act(async () => {
      await new Promise((res) => setTimeout(res, LIVE_COUNT_DEBOUNCE_MS + 50));
    });
    await waitFor(() => expect(nOf('live-count')).toBe(String(engineN())), { timeout: 15_000 });
    const urls = spy.mock.calls.map((c) => String(c[0]));
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) {
      expect(u, u).toMatch(/^\/data\//);
      expect(u, u).not.toMatch(/live|rent|\?/);
    }
    spy.mockRestore();
  }, 30_000);
  it('/profile: 같은 계산 · 줄에서 값을 바꾸면 다시 셈 · "N곳 보기" 글도 같은 N', async () => {
    openAt('/profile');
    fireEvent.click(screen.getByTestId('v2p-head-property_types'));
    fireEvent.click(within(screen.getByTestId('v2p-edit-property_types')).getByRole('button', { name: plain.profile.types.officetel }));
    await act(async () => {
      await new Promise((res) => setTimeout(res, LIVE_COUNT_DEBOUNCE_MS + 50));
    });
    const n = engineN();
    await waitFor(() => expect(nOf('v2p-count')).toBe(String(n)), { timeout: 15_000 });
    expect(screen.getByTestId('v2p-go-list').textContent).toBe(`${n.toLocaleString('ko-KR')}${plain.profile.showSuffix}`);
  }, 30_000);
});
