/**
 * P61-1 §1 D234 구역 카드 모형 묶음의 계획 단계 한 줄: 출처 줄 앞, concept·unknown만(notice·approved는 지금 문구 그대로), 옛 파일(필드 없음)은 unknown.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { MassingFile, PlanStage } from '../src/data/massing';
import { MassingNote } from '../src/features/map/future/FutureCard';
import { useMapStore } from '../src/features/map/state/useMapStore';

const ROOT = path.resolve(__dirname, '..');
const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'future-view', 'out', 'massing', 'fixture-view-a.fixture.json'), 'utf8')) as MassingFile;

afterEach(() => {
  cleanup();
  useMapStore.setState({ massing: {} });
});

const show = (stage: PlanStage | undefined) => {
  const f = { ...fixture, plan_stage: stage } as MassingFile;
  if (stage === undefined) delete (f as Partial<MassingFile>).plan_stage;
  useMapStore.getState().addMassing(f);
  render(<MassingNote project="fixture-view-a" />);
  return screen.queryByTestId('massing-plan-stage');
};

describe('P61-1 카드 계획 단계 줄', () => {
  it('concept: 구상 단계 문장이 출처 줄 앞에', () => {
    const el = show('concept')!;
    expect(el.textContent).toBe('구상 단계의 예시 배치예요. 크게 바뀔 수 있어요.');
    const note = screen.getByTestId('massing-note');
    const kids = [...note.children];
    expect(kids.indexOf(el)).toBeLessThan(kids.indexOf(screen.getByTestId('massing-sources')));
  });
  it('unknown: 확인하지 못했다는 한 줄', () => {
    expect(show('unknown')!.textContent).toBe('계획 단계를 확인하지 못했어요.');
  });
  it('notice·approved: 줄 없음', () => {
    expect(show('notice')).toBeNull();
    cleanup();
    useMapStore.setState({ massing: {} });
    expect(show('approved')).toBeNull();
  });
  it('필드가 없는 옛 파일은 unknown으로 본다', () => {
    expect(show(undefined)!.dataset.planStage).toBe('unknown');
  });
});
