// @vitest-environment jsdom
/**
 * P37 E-2 (새 결정 2) "1km 안": 단지 대표점 → 구역 경계 최단 거리(구역 안이면 0m), 1km 경계 포함, 그릴 미래 사업 0건이면 숨김,
 * 있는데 1km 안에 없으면 "1km 안에 등록된 미래 사업이 없어요". 가격·영향 말 없이 이름·거리·근거 수준·검토 상태만.
 */
import { createElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { FutureNearby } from '../src/features/map/future/FutureCard';
import { distanceToZoneM, nearbyFutureProjects } from '../src/features/map/future/model';
import { NEARBY_BASIS } from '../src/features/map/future/ids';
import type { FutureProjectOut } from '../src/data/future';
import { FIXTURE_FILE, projectOf, setFuture } from './helpers/futureView';

afterEach(cleanup);
// 127.0000~127.0010 × 37.5000~37.5010 정사각 구역
const SQ = [[[[127, 37.5], [127.001, 37.5], [127.001, 37.501], [127, 37.501], [127, 37.5]]]];
const M_PER_DEG = 111_320;
const lonM = M_PER_DEG * Math.cos((37.5005 * Math.PI) / 180);

describe('P37 E-2 거리 함수', () => {
  it('구역 안이면 0m(경계 위 포함 근처도 0에 가깝다)', () => {
    expect(distanceToZoneM([127.0005, 37.5005], SQ)).toBe(0);
  });
  it('경계까지 최단 거리(동쪽 100m, 북쪽 200m, 모서리 대각선)', () => {
    expect(distanceToZoneM([127.001 + 100 / lonM, 37.5005], SQ)!).toBeCloseTo(100, 0);
    expect(distanceToZoneM([127.0005, 37.501 + 200 / M_PER_DEG], SQ)!).toBeCloseTo(200, 0);
    const d = distanceToZoneM([127.001 + 30 / lonM, 37.501 + 40 / M_PER_DEG], SQ)!;
    expect(d).toBeGreaterThan(49);
    expect(d).toBeLessThan(51);
  });
  it('1km 경계: 999m는 안, 1,001m는 밖(경계 포함), 가까운 순', () => {
    const p = (id: string, zone: number[][][][]) => ({ ...projectOf(FIXTURE_FILE(), 'A'), id, zone }) as FutureProjectOut;
    const near = [127.001 + 999 / lonM, 37.5005] as const;
    const far = [127.001 + 1001 / lonM, 37.5005] as const;
    expect(nearbyFutureProjects(near, [p('a', SQ)]).map((x) => x.project.id)).toEqual(['a']);
    expect(nearbyFutureProjects(far, [p('a', SQ)])).toEqual([]);
    const inside = nearbyFutureProjects([127.0005, 37.5005], [p('b', SQ)])[0]!;
    expect(inside.distanceM).toBe(0);
  });
});

describe('P37 E-2 단지 인스펙터 줄', () => {
  const A = projectOf(FIXTURE_FILE(), 'A');
  it('그릴 미래 사업이 0건(상태 none)이면 그리지 않는다', () => {
    setFuture(FIXTURE_FILE(), 'none');
    const r = render(createElement(FutureNearby, { point: [127.031, 37.5058] }));
    expect(r.container.innerHTML).toBe('');
  });
  it('있는데 1km 안에 없으면 안내 문구 + 거리 기준', () => {
    setFuture(FIXTURE_FILE());
    render(createElement(FutureNearby, { point: [127.1, 37.47] }));
    expect(screen.getByTestId('future-nearby-title').textContent).toBe('1km 안에 등록된 미래 사업이 없어요');
    expect(screen.getByTestId('future-nearby').textContent).toContain(NEARBY_BASIS);
  });
  it('1km 안: "1km 안의 미래 사업 n곳" + 목록(이름·거리·근거 수준·검토 상태)', () => {
    setFuture(FIXTURE_FILE());
    render(createElement(FutureNearby, { point: [127.0305, 37.5045] }));
    expect(screen.getByTestId('future-nearby-title').textContent).toMatch(/^1km 안의 미래 사업 \d곳$/);
    const item = screen.getAllByTestId('future-nearby-item').find((x) => x.dataset.project === A.id)!;
    expect(item.textContent).toMatch(/\d+m · 계획 범위 · 검토 전/);
  });
});
