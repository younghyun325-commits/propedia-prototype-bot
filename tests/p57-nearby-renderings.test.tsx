/**
 * P57 D201 단지 카드 "주변 사업 조감도": 구역 안·1km 안(planOutlook 목록) 중 조감도 기록이 있는 사업만, 최대 3개, 거리 가까운 순, "구역 안" 또는 100m 반올림 "약 n m(직선)",
 * 기록이 없으면 섹션 없음, 기록 2건이면 [다른 출처 1개 더 보기]. 가짜 사업·기록은 이 파일 안에서만.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NEARBY_RENDERINGS_MAX, distanceText, nearbyRenderingsOf, roundTo100m } from '../src/domain/media';
import { NearbyRenderings } from '../src/features/map/inspector/PlanOutlookSection';
import { useMapStore } from '../src/features/map/state/useMapStore';
import type { FutureProjectOut, FutureRenderingOut } from '../src/data/future';
import type { PlanOutlookItem } from '../src/domain/planOutlook';

afterEach(cleanup);
const rend = (id: string, confirmed = false): FutureRenderingOut => ({
  id,
  title: `${id} 페이지`,
  publisher: '서울특별시',
  url: `https://news.seoul.go.kr/${id}`,
  date: null,
  rights: 'link_only',
  image: null,
  permission_scope: null,
  caption_note: '용역사가 그린 초안이라 실제와 다를 수 있어요',
  added_by: 'claude',
  confirmed,
});
const proj = (id: string, renderings: FutureRenderingOut[]) => ({ id, name: `${id} 사업`, renderings }) as unknown as FutureProjectOut;
const item = (id: string, distanceM: number, kind: 'ready' | 'pending' = 'ready') => ({ kind, id, name: id, inside: distanceM === 0, distanceM }) as unknown as PlanOutlookItem;

describe('P57 주변 사업 조감도', () => {
  it('기록 있는 ready 사업만, 거리 순, 최대 3개', () => {
    const projects = [proj('a', [rend('a1')]), proj('b', []), proj('c', [rend('c1')]), proj('d', [rend('d1')]), proj('e', [rend('e1')])];
    const items = [item('e', 900), item('a', 420), item('b', 10), item('c', 0), item('d', 650), item('x', 5, 'pending')];
    const out = nearbyRenderingsOf(items, projects);
    expect(NEARBY_RENDERINGS_MAX).toBe(3);
    expect(out.map((n) => n.projectId)).toEqual(['c', 'a', 'd']);
    expect(out[0]).toMatchObject({ inside: true, distanceM: 0 });
  });
  it('거리 글: 구역 안 / 100m 단위 반올림 "약 n m(직선)"', () => {
    expect(distanceText(true, 0)).toBe('구역 안');
    expect(distanceText(false, 420)).toBe('약 400m(직선)');
    expect(distanceText(false, 450)).toBe('약 500m(직선)');
    expect(distanceText(false, 30)).toBe('약 100m(직선)');
    expect(roundTo100m(1000)).toBe(1000);
  });
  it('화면: 기록이 없으면 섹션 없음', () => {
    useMapStore.setState({ future: { status: 'ready', file: { projects: [proj('a', [])], pending: [] } as never } });
    render(<NearbyRenderings items={[item('a', 0)]} />);
    expect(screen.queryByTestId('nearby-renderings')).toBeNull();
  });
  it('화면: 사업 이름·거리·출처 카드 1장, 2건이면 [다른 출처 1개 더 보기]', () => {
    useMapStore.setState({ future: { status: 'ready', file: { projects: [proj('a', [rend('a1'), rend('a2')]), proj('c', [rend('c1')])], pending: [] } as never } });
    render(<NearbyRenderings items={[item('a', 420), item('c', 0)]} />);
    const rows = screen.getAllByTestId('nearby-rendering');
    expect(rows.map((r) => r.getAttribute('data-id'))).toEqual(['c', 'a']);
    expect(screen.getAllByTestId('nearby-rendering-distance').map((x) => x.textContent)).toEqual(['구역 안', '약 400m(직선)']);
    expect(screen.getAllByTestId('nearby-rendering-card')).toHaveLength(2);
    fireEvent.click(screen.getByTestId('nearby-rendering-more'));
    expect(screen.getAllByTestId('nearby-rendering-card')).toHaveLength(3);
    expect(screen.getAllByTestId('media-source-unconfirmed').length).toBe(3);
  });
});
