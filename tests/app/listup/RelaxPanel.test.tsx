/** A05-2 I 완화 제안: 묶음 1이 0~2곳일 때만, 적용 → 확인된 사용자 값 저장·이력, 되돌리기, 제안 없음 문장, 돈 조건 제안 없음 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RelaxPanel from '../../../src/app/listup/RelaxPanel';
import { listupRun } from '../../../src/engine/listup/run';
import { useAnalysisStore } from '../../../src/store/analysis';
import { clearAllState } from '../../../src/dev/presets';
import { revertIntakeTo } from '../../../src/lib/intakeStore';
import { emptyIntake } from '../../../src/domain/intakeProfile';
import type { IntakeFields } from '../../../src/domain/intakeStored';
import { NO_RELAX_NOTE } from '../../../src/engine/listup/sort';
import { dataOf, est, f, money, row, TODAY } from '../../listup/helpers';
import { openList, ready, seed } from './listHarness';

vi.setConfig({ testTimeout: 30_000 });
beforeEach(() => {
  clearAllState();
  useAnalysisStore.setState({ profile: null, profileHistory: [], conditionProfile: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const cheap = (id: string, households: number) => row(id, { households, area_types_m2: [84], summary: { est: { '30': est(60_000, 55_000, 65_000) } } });
const data = dataOf([cheap('a', 300), cheap('b', 400), cheap('c', 500), cheap('big', 2000)]);
const m = money(100_000, 120_000);

function show(fields: IntakeFields, onApplied = vi.fn()) {
  useAnalysisStore.setState({ profile: { ...emptyIntake('2026-12-01T00:00:00Z'), fields } });
  const result = listupRun({ fields, money: m }, data, { today: TODAY, relaxBasis: 'known_fit' });
  render(
    <MemoryRouter>
      <RelaxPanel result={result} fields={fields} money={m} data={data} knownFit={result.counts.knownFit} onApplied={onApplied} />
    </MemoryRouter>,
  );
  return { result, onApplied };
}

describe('A05-2 RelaxPanel', () => {
  it('1곳: 제안(최대 3개, 돈 조건 없음) → 적용하면 확인된 "내가 고름"으로 저장 + 이력 + 되돌리기', () => {
    const fields: IntakeFields = { must: f(['large_complex']), use: f('live') };
    const { result, onApplied } = show(fields);
    expect(result.counts.knownFit).toBe(1);
    // 대단지 필수로 3곳이 빠지고 1곳만 남음 → 필수를 선택으로 바꾸면 4곳
    const rows = screen.getAllByTestId('relax-row');
    expect(rows.length).toBeLessThanOrEqual(3);
    for (const r of rows) expect(r.getAttribute('data-relax')).not.toMatch(/cash|income|loan|price|money/);
    expect(rows[0]!.textContent).toContain("필수 조건 '대단지'를 선택으로 바꾸면 4곳이 나와요.");
    fireEvent.click(screen.getAllByTestId('relax-apply')[0]!);
    expect(onApplied).toHaveBeenCalled();
    const st = useAnalysisStore.getState();
    expect(st.profile!.fields.must).toMatchObject({ value: [], source: 'user', confirmed: true });
    expect(st.profileHistory[0]!.fields.must!.value).toEqual(['large_complex']);
    expect(revertIntakeTo(0)).toBe(true);
    expect(useAnalysisStore.getState().profile!.fields.must!.value).toEqual(['large_complex']);
  });
  it('제안이 없으면 relaxNote + [조건 다시 보기](/profile)', () => {
    const only = dataOf([row('x', { area_types_m2: [84], summary: { est: { '30': est(300_000, 280_000, 320_000) } } }), cheap('y', 300)]);
    const fields: IntakeFields = { use: f('live') };
    useAnalysisStore.setState({ profile: { ...emptyIntake('2026-12-01T00:00:00Z'), fields } });
    const result = listupRun({ fields, money: m }, only, { today: TODAY, relaxBasis: 'known_fit' });
    render(
      <MemoryRouter>
        <RelaxPanel result={result} fields={fields} money={m} data={only} knownFit={result.counts.knownFit} onApplied={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('relax-note').textContent).toBe(NO_RELAX_NOTE);
    expect(screen.getByTestId('relax-review').getAttribute('href')).toBe('/profile');
  });
});

describe('A05-2 /list 완화 제안 자리', () => {
  it('묶음 1이 3곳 이상이면 안 보이고(N2c), 0곳이면 보임(N4c 아파트 탭)', async () => {
    seed('N2c');
    openList();
    await ready();
    expect(screen.queryByTestId('relax-panel')).toBeNull();
    cleanup();
    seed('N4c');
    openList('/list?type=apt');
    await ready();
    await waitFor(() => expect(screen.getByTestId('relax-panel')).toBeTruthy());
  });
});
