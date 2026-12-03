/**
 * P43 C-3 지도 관심 단지 표시. 지도 그림(MapLibre)은 jsdom에서 그리지 않아 MapView가 쓰는 순수 함수와 레이어 탭 스위치를 본다.
 * - 관심 별(★)은 핀이 그려진 단지에만(대시보드), 핀 크기·색은 그대로(별은 핀과 따로인 HTML 마커, 지도 레이어 원 크기는 바꾸지 않음)
 * - "관심 단지만 보기"(기본 끔): 켜면 관심 단지 + 고른 단지만
 * - 중개사 점은 작은 회색 원, 글자(번호) 없음
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { interestPinFilter, starsOnShownPins } from '../src/features/map/map/interestPins';
import { LayersTab } from '../src/features/map/panel/LayersTab';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { DashModeContext } from '../src/lib/dashMode';
import { INTEREST_COPY } from '../src/lib/interestCopy';
import { BROKER_DOT_STYLE } from '../src/config/mapStyles';
import { brokerDot } from '../src/config/colors';
import type { Manifest } from '../src/features/map/api/map';

afterEach(cleanup);

const P = (id: string) => ({ complexId: id });

describe('P43 C-3 관심 핀(순수)', () => {
  it('"관심 단지만 보기" 끔 = 모두, 켬 = 관심 + 고른 단지', () => {
    const pts = ['a', 'b', 'c', 'd'].map(P);
    expect(interestPinFilter(pts, { on: false, favoriteIds: ['b'], selectedId: null })).toEqual(pts);
    expect(interestPinFilter(pts, { on: true, favoriteIds: ['b', 'z'], selectedId: 'd' }).map((p) => p.complexId)).toEqual(['b', 'd']);
    expect(interestPinFilter(pts, { on: true, favoriteIds: [], selectedId: null })).toEqual([]);
  });
  it('별은 핀이 그려진 단지에만(대시보드), 옛 흐름은 그대로', () => {
    const fav = ['a', 'b'].map(P);
    const key = (p: { complexId: string }) => `cx:${p.complexId}`;
    expect(starsOnShownPins(fav, key, new Set(['cx:a']), true).map((p) => p.complexId)).toEqual(['a']);
    expect(starsOnShownPins(fav, key, new Set(), true)).toEqual([]);
    expect(starsOnShownPins(fav, key, new Set(), false)).toEqual(fav);
  });
  it('별·중개사 점 모양: 별 크기 고정(13px, P28 아이콘 예외 그대로), 점은 8px 원 · 색은 colors.ts', () => {
    const css = fs.readFileSync(path.join(process.cwd(), 'src/features/map/map.css'), 'utf8');
    const star = /\.map-fav-star \{([^}]*)\}/.exec(css)![1]!;
    expect(star).toContain('font-size: 13px');
    const dot = /\.map-broker-dot \{([^}]*)\}/.exec(css)![1]!;
    expect(dot).toContain('width: 8px');
    expect(dot).toContain('border-radius: 9999px');
    expect(BROKER_DOT_STYLE.fill).toBe(brokerDot.fill);
    // MapView 점 마커는 글자 없이 빈 span(번호 라벨 없음)
    const mv = fs.readFileSync(path.join(process.cwd(), 'src/features/map/map/MapView.tsx'), 'utf8');
    expect(mv).toMatch(/className="map-broker-dot"[^>]*\/>/);
  });
});

describe('P43 C-3 레이어 탭 "관심 단지만 보기"', () => {
  const manifest = { groups: [], layers: [] } as unknown as Manifest;
  it('대시보드에만, 기본 끔, 누르면 appLayer.interestOnly', () => {
    useAppLayer.setState({ interestOnly: false });
    render(
      <DashModeContext.Provider value={true}>
        <LayersTab manifest={manifest} />
      </DashModeContext.Provider>,
    );
    const sw = screen.getByTestId('interest-only-switch');
    expect(sw.textContent).toContain(INTEREST_COPY.onlyLayer);
    expect(sw.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(sw);
    expect(useAppLayer.getState().interestOnly).toBe(true);
    expect(sw.getAttribute('aria-checked')).toBe('true');
    useAppLayer.setState({ interestOnly: false });
    cleanup();
    render(<LayersTab manifest={manifest} />);
    expect(screen.queryByTestId('interest-only-switch')).toBeNull();
  });
});
