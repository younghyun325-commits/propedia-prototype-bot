/** A05 `/list` 화면 테스트 도우미: 프리셋 프로필(scripts/review/intakePreset — 화면 검사와 같은 값)로 store를 채우고 실제 public/data로 연다 */
import { render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../../../src/router';
import { clearAllState } from '../../../src/dev/presets';
import { useAnalysisStore } from '../../../src/store/analysis';
import { intakePresetProfile } from '../../../scripts/review/intakePreset';
import type { IntakeProfile } from '../../../src/domain/intakeStored';
import { installFetch } from '../../helpers/smokeHarness';

export function seed(preset: string | null, edit?: (p: IntakeProfile) => IntakeProfile): void {
  clearAllState();
  useAnalysisStore.setState({ profile: null, profileHistory: [], purpose: 'unset', pathTouchedByUser: false, conditionProfile: null, checkCart: [] });
  if (!preset) return;
  const { profile, sections } = intakePresetProfile(preset);
  useAnalysisStore.setState({ ...sections, profile: edit ? edit(profile) : profile, conditionProfile: null });
}

export function openList(entry = '/list', beforeRender?: () => void) {
  installFetch();
  beforeRender?.();
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [entry] });
  render(<RouterProvider router={r} />);
  return { r, here: () => `${r.state.location.pathname}${r.state.location.search}` };
}

/** 리스트가 그려질 때까지(마스터·규칙·금리 받기) */
export async function ready(): Promise<void> {
  await waitFor(() => expect(screen.getByTestId('list-ready')).toBeTruthy(), { timeout: 15_000 });
}
