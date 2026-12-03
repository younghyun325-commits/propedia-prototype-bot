/**
 * P55 유형 칩 화면 테스트 공용: TypeLensSection만 그리고(조건 패널 밖에서도 같은 부품), 칩 개수가 나올 때까지 기다린다.
 */
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TypeLensSection from '../../src/components/conditions/TypeLensSection';
import { useAnalysisStore, emptySections } from '../../src/store/analysis';
import type { Purpose } from '../../src/domain/purpose';
import { ensureProfile } from '../../src/lib/conditionProfileStore';

export function resetWithPurpose(purpose: Purpose): void {
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null, purpose, pathTouchedByUser: false });
  ensureProfile();
}

export const renderLens = () =>
  render(
    <MemoryRouter>
      <TypeLensSection />
    </MemoryRouter>,
  );

/** 보이는 칩 하나의 개수가 나올 때까지 */
export const countsReady = async (id = 'officetel_only') => {
  if (!screen.queryByTestId(`lens-chip-${id}`)) screen.getByTestId('lens-more-toggle').click();
  await waitFor(() => expect(screen.getByTestId(`lens-count-${id}`)).toBeInTheDocument(), { timeout: 15_000 });
};

export const lensOn = (id: string): boolean => {
  const v = useAnalysisStore.getState().conditionProfile?.fields[`pref.${id}`]?.value as { selected?: boolean } | null | undefined;
  return v?.selected === true;
};

export const groupChipIds = () => [...(screen.queryByTestId('lens-group-chips')?.querySelectorAll('[data-testid^="lens-chip-"]') ?? [])].map((e) => e.getAttribute('data-testid')!.replace('lens-chip-', ''));
export const moreChipIds = () => [...(screen.queryByTestId('lens-more-chips')?.querySelectorAll('[data-testid^="lens-chip-"]') ?? [])].map((e) => e.getAttribute('data-testid')!.replace('lens-chip-', ''));
