/**
 * P33 D 용도지역 색인(src/config/zoningExplain.ts): 강남구 종류만, 설명 규칙(숫자 없음·길이·금지어), 검토 전 표시, 같은 색 안내.
 */
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { ZONING_LEGEND } from '../src/config/zoningExplain';
import { ZoningLegend } from '../src/features/map/panel/ZoningLegend';
import { sameColorAs } from '../src/lib/zoningView';
import { forbiddenIn } from '../src/lib/wording';
import { TERM_DRAFT_NOTE } from '../src/lib/termCopy';
import { GLOSSARY_INDEX } from '../src/config/glossaryTerms';

/** 브이월드 데이터 API LT_C_UQ111 강남구 393개 도형의 이름(2026-11-20, scripts/map/probe-zoning-count.ts) */
const GANGNAM_KINDS = ['제2종일반주거지역', '제1종일반주거지역', '일반상업지역', '제3종일반주거지역', '준주거지역', '제1종전용주거지역', '자연녹지지역', '생산녹지지역', '근린상업지역'];

describe('P33 D 용도지역 색인', () => {
  it('강남구에 있는 종류만(9개), 빠짐·더함 없음', () => {
    expect(ZONING_LEGEND.map((z) => z.name).sort()).toEqual([...GANGNAM_KINDS].sort());
  });
  it('색은 브이월드 범례 그림 값(2026-11-20 확인)', () => {
    const c = Object.fromEntries(ZONING_LEGEND.map((z) => [z.name, z.color]));
    expect(c).toMatchObject({ 제2종일반주거지역: '#feff66', 제1종일반주거지역: '#ffffa3', 제3종일반주거지역: '#fee066', 일반상업지역: '#fea3e0', 준주거지역: '#ffff66', 자연녹지지역: '#e0fea3' });
  });
  it('한 줄 설명: 숫자 없음, 40자 이하, 금지어 없음, 모두 검토 끝(P63-2d H-52 영현 일괄 승인)', () => {
    for (const z of ZONING_LEGEND) {
      expect(z.explain, z.name).not.toMatch(/\d/);
      expect(z.explain.length, z.name).toBeLessThanOrEqual(40);
      expect(forbiddenIn(z.explain), z.name).toEqual([]);
      expect(z.review, z.name).toBe('reviewed');
    }
  });
  it('지도에서 같은(거의 같은) 색인 짝을 알려 준다', () => {
    expect(sameColorAs('일반상업지역')).toEqual(['근린상업지역']);
    expect(sameColorAs('자연녹지지역')).toEqual(['생산녹지지역']);
    expect(sameColorAs('준주거지역')).toContain('제2종일반주거지역');
    expect(sameColorAs('제3종일반주거지역')).toEqual([]);
  });
  it('그리기: 9줄 + 색 네모 + 검토 전 표시 + 용도지역 쉬운 설명 연결', () => {
    expect(GLOSSARY_INDEX.some((t) => t.id === 'zoning')).toBe(true);
    const { getAllByTestId, getByTestId } = render(<ZoningLegend />);
    const rows = getAllByTestId('zoning-legend-row');
    expect(rows).toHaveLength(9);
    rows.forEach((r, i) => expect(r.getAttribute('data-color')).toBe(ZONING_LEGEND[i]!.color));
    expect(getByTestId('zoning-legend-draft').textContent).toBe(TERM_DRAFT_NOTE);
    expect(getByTestId('zoning-legend').querySelector('[data-term]')).not.toBeNull();
  });
});
