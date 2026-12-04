/**
 * DS10 보충 2(D538) 상세가 열린 채 지도 구역 카드: 좁은 창이면 상세를 낮게(low) 내려 카드가 그 위 지도에 보이고, 카드를 닫으면 되돌림.
 * 넓은 창(상세 = 왼쪽 패널)은 지도 오른쪽이 비어 있어 그대로. 실제 "화면 안에 보이고 가려지지 않음"은 화면 검사 ds10-s6fix(360·390·1280).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ListDetail from '../../src/app/v2/list/ListDetail';
import { resolveDetail } from '../../src/app/v2/list/detailModel';
import { FIXTURE_DETAIL_FIELDS, FIXTURE_EXCLUDED, FIXTURE_ITEMS, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';

const ROOT = path.resolve(__dirname, '../..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
afterEach(cleanup);

const renderDetail = (desktop: boolean, low: boolean) => {
  const t = resolveDetail('fx-1', FIXTURE_ITEMS, FIXTURE_EXCLUDED, FIXTURE_ROWS)!;
  const noop = () => {};
  render(
    <MemoryRouter>
      <div data-ui="v2">
        <ListDetail target={t} fields={FIXTURE_DETAIL_FIELDS} today={FIXTURE_TODAY} desktop={desktop} low={low} checked={false} cartFull={false} onCart={noop} faved={false} onFav={noop} onClose={noop} />
      </div>
    </MemoryRouter>,
  );
  return screen.getByTestId('v2-detail');
};

describe('상세 낮게 내리기', () => {
  it('좁은 창 + 구역 카드 열림 → v2d--low · data-low="1"', () => {
    const d = renderDetail(false, true);
    expect(d.className).toContain('v2d--low');
    expect(d.getAttribute('data-low')).toBe('1');
  });
  it('구역 카드 없음 → 원래 높이', () => {
    const d = renderDetail(false, false);
    expect(d.className).not.toContain('v2d--low');
    expect(d.getAttribute('data-low')).toBeNull();
  });
  it('넓은 창은 low를 받아도 그대로(왼쪽 패널)', () => {
    const d = renderDetail(true, true);
    expect(d.className).not.toContain('v2d--low');
    expect(d.getAttribute('data-low')).toBeNull();
  });
  it('CSS: 낮게 = 아래 28%(top 72%), 펼친 원문 쪽은 좁은 창에서 높이 상한', () => {
    expect(read('src/app/v2/list/listDetail.css')).toMatch(/\.v2d--mob\.v2d--low \{\s*top: 72%;/);
    const css = read('src/app/v2/list/listV2.css');
    expect(css).toMatch(/@media \(max-width: 899px\) \{[^}]*\.v2l-gosi-card__page \{\s*max-height: 140px;/);
    expect(css).toMatch(/@media \(min-width: 900px\) \{[^}]*\.v2l-gosi-card__page \{\s*max-height: min\(240px, 30vh\);/);
    // 구역 카드는 지도 보기 단추 묶음(z 3) 위
    expect(css).toMatch(/\.v2l-zonecard \{\s*z-index: 4;/);
    expect(read('src/app/v2/list/ListMap.tsx')).toContain("className: 'v2l-zonecard'");
  });
});

describe('지도 구역 카드 열기·닫기 알림', () => {
  const src = read('src/app/v2/list/ListMap.tsx');
  it('고시 구역·정비사업 구역 카드 모두 한 함수(openZoneCard)로 열고, 좁은 창이면 열 때 true · 닫힐 때 false', () => {
    expect(src.match(/openZoneCard\(m, gosiCardEl\(/g)?.length).toBe(1);
    expect(src.match(/openZoneCard\(m, redevCardEl\(/g)?.length).toBe(1);
    expect(src).toMatch(/if \(narrow\) cb\.current\.onZoneCard\?\.\(false\)/);
    expect(src).toMatch(/cb\.current\.onZoneCard\?\.\(true\)/);
    // 좁은 창 카드는 점 아래로(anchor top) + 점을 위쪽 1/4로 옮겨 카드가 내려간 상세 위에 들어오게
    expect(src).toMatch(/className: 'v2l-zonecard'[^)]*anchor: 'top'/);
  });
  it('ListV2: 구역 카드 상태를 상세 low로(넓은 창은 false)', () => {
    const v = read('src/app/v2/list/ListV2.tsx');
    expect(v).toContain('onZoneCard={setZoneCard}');
    expect(v).toContain('low={!desktop && zoneCard}');
  });
});
