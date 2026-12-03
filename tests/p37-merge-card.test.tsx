/**
 * P37 D-2 (새 결정 4) 지금 지도 사업과 같은 곳이면 카드 하나 + '미래 모습' 섹션, 자료 대기면 "미래 모습 자료 준비 중" 한 줄(가상 모드가 아니어도),
 * [지도에서 계획 보기]는 보기 시점을 '계획'으로 바꾸고 그 구역으로 이동.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { FutureSection } from '../src/features/map/future/FutureCard';
import { PENDING_LINE, sectionSummary } from '../src/features/map/future/cardModel';
import { futureForExisting } from '../src/features/map/future/model';
import { selectFutureProject, zoneBbox } from '../src/features/map/future/select';
import { EXISTING_PROJECTS_SOURCE } from '../src/features/map/future/ids';
import { useMapStore } from '../src/features/map/state/useMapStore';
import type { FutureProjectsFile } from '../src/data/future';
import { FIXTURE_FILE, REAL_FILE, projectOf, renderQ, setFuture, stubFeedFetch } from './helpers/futureView';

const KEYS = { 'project:1': 'apgujeong-6-1-hanyang7', 'project:2': 'ilwon-daecheong-north-moatown' };
/** 가상 A를 지금 지도 사업 project:1과 같은 곳으로 바꾼 자료 */
function mergedFile(): FutureProjectsFile {
  const f = FIXTURE_FILE();
  const a = projectOf(f, 'A');
  f.projects = f.projects.map((p) => (p.id === a.id ? { ...p, id: KEYS['project:1'], geometry_source: EXISTING_PROJECTS_SOURCE } : p));
  return f;
}

beforeEach(() => stubFeedFetch());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P37 D-2 자료 대기(실제 자료)', () => {
  it('자료 대기 사업(모아타운) → "미래 모습 자료 준비 중(고시 숫자 대기)" 한 줄, 그릴 수 있는 사업(P38: 한양7차)은 한 줄 대신 섹션', () => {
    setFuture(REAL_FILE(), 'none', { projectKeys: KEYS });
    renderQ(<FutureSection featureId="project:2" />);
    expect(screen.getByTestId('future-pending-line').textContent).toBe(PENDING_LINE);
    expect(screen.getByTestId('future-pending-line').dataset.project).toBe('ilwon-daecheong-north-moatown');
    expect(screen.queryByTestId('future-section')).toBeNull();
    cleanup();
    expect(futureForExisting(REAL_FILE(), KEYS['project:1'])?.kind).toBe('ready');
  });
  it('미래 자료가 없는 사업이면 아무것도 그리지 않는다', () => {
    setFuture(REAL_FILE(), 'none', { projectKeys: { 'project:9': 'other-key' } });
    const r = renderQ(<FutureSection featureId="project:9" />);
    expect(r.container.innerHTML).toBe('');
  });
});

describe('P37 D-2 같은 곳이면 카드 하나 + 미래 모습 섹션', () => {
  it('지도에서 고르면 지금 사업 카드(project:1)를 열고 섹션을 펼친다 — future: 카드는 만들지 않음', () => {
    setFuture(mergedFile(), 'ready', { projectKeys: KEYS });
    act(() => selectFutureProject(KEYS['project:1']));
    expect(useMapStore.getState().selected).toEqual({ kind: 'project', id: '1' });
    expect(useMapStore.getState().futureSectionOpen).toBe(true);
    // 같은 곳이 아닌 사업은 future: 카드
    act(() => selectFutureProject(projectOf(FIXTURE_FILE(), 'B').id));
    expect(useMapStore.getState().selected).toEqual({ kind: 'future', id: projectOf(FIXTURE_FILE(), 'B').id });
    expect(useMapStore.getState().futureSectionOpen).toBe(false);
  });
  it('섹션: 접힌 요약 "계획 최고 n층 · 계획 범위 · 검토 전", 펼치면 숫자 3개·숫자 표·조감도·[지도에서 계획 보기]', () => {
    const f = mergedFile();
    setFuture(f, 'ready', { projectKeys: KEYS });
    renderQ(<FutureSection featureId="project:1" />);
    const p = (futureForExisting(f, KEYS['project:1']) as { project: FutureProjectsFile['projects'][number] }).project;
    expect(screen.getByTestId('future-section-summary').textContent).toBe(sectionSummary(p));
    expect(sectionSummary(p)).toBe('계획 최고 35층 · 계획 범위 · 검토 전');
    expect(screen.getByTestId('future-section').dataset.open).toBe('0');
    fireEvent.click(screen.getByTestId('future-section-head'));
    expect(screen.getByTestId('future-core')).toBeTruthy();
    expect(screen.getByTestId('future-numbers')).toBeTruthy();
    expect(screen.getByTestId('future-renderings')).toBeTruthy();
    const req = vi.spyOn(useMapStore.getState(), 'requestView');
    fireEvent.click(screen.getByTestId('future-show-plan'));
    expect(useMapStore.getState().futureView).toBe('plan');
    expect(req).toHaveBeenCalledWith({ type: 'bbox', bbox: zoneBbox(p)! });
  });
  it('지도에서 눌러 들어오면(futureSectionOpen) 펼친 채로, 기본 상태 글자 수(P38 글자 예산)', () => {
    setFuture(mergedFile(), 'ready', { projectKeys: KEYS, futureSectionOpen: true });
    renderQ(<FutureSection featureId="project:1" />);
    expect(screen.getByTestId('future-section').dataset.open).toBe('1');
    cleanup();
    setFuture(mergedFile(), 'ready', { projectKeys: KEYS });
    const r = renderQ(<FutureSection featureId="project:1" />);
    const n = (r.container.textContent ?? '').replace(/\s/g, '').length;
    console.log(`[P37 G] '미래 모습' 섹션 기본(접힘) 글자 수 ${n}`);
    expect(n).toBeLessThan(60);
  });
  it('가상 예시 모드(가상 자료)에서는 실제 자료 대기 줄이 섞이지 않는다', () => {
    setFuture(FIXTURE_FILE(), 'ready', { projectKeys: KEYS });
    const r = renderQ(<FutureSection featureId="project:1" />);
    expect(r.container.innerHTML).toBe('');
  });
});
