/**
 * DS5-5 C(D507) 상세 덩어리 나누기 — 구역 순서 그대로(앞쪽 = 가격·비교, 나머지 = 미리 받는 아래쪽 덩어리), 받는 동안 자리만,
 * 상세 파일이 받아지는 순간 아래쪽 덩어리 받기 시작(prefetch), 붙은 뒤 구역 차례 = DETAIL_SECTIONS 차례.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ListDetail, { DETAIL_SECTIONS } from '../../src/app/v2/list/ListDetail';
import { DETAIL_FIRST, DETAIL_LOWER } from '../../src/app/v2/list/detailSections';
import { resolveDetail } from '../../src/app/v2/list/detailModel';
import { FIXTURE_DETAIL_FIELDS, FIXTURE_EXCLUDED, FIXTURE_ITEMS, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';

const ROOT = path.resolve(__dirname, '../..');
afterEach(cleanup);

describe('구역 나누기', () => {
  it('앞쪽 + 아래쪽 = 전체 순서 그대로(앞쪽은 맨 앞 연속 구간)', () => {
    expect([...DETAIL_FIRST, ...DETAIL_LOWER]).toEqual([...DETAIL_SECTIONS]);
    expect(DETAIL_FIRST).toEqual(['price', 'cmp']);
  });
  it('상세 파일이 받아지는 순간 아래쪽 덩어리 받기를 시작(모듈 맨 위에서 import 호출)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/app/v2/list/ListDetail.tsx'), 'utf8');
    expect(src).toMatch(/const lowerOnce = \(\) => \(lowerPromise \?\?= import\('\.\/DetailLower'\)\);/);
    expect(src).toMatch(/^void lowerOnce\(\);$/m);
    // 아래쪽 구역 코드가 상세 첫 덩어리에 정적으로 들어오지 않음
    for (const m of ['./infoBoxes', './InfoBoxView', './RedevBox', './redevView', '../../../copy/plainZoning']) expect(src).not.toContain(`from '${m}'`);
  });
  it('붙은 뒤 화면 구역 차례 = 배열 차례(가격 → 비교 → 구역 → … → 확인 → 내 AI)', async () => {
    const t = resolveDetail('fx-1', FIXTURE_ITEMS, FIXTURE_EXCLUDED, FIXTURE_ROWS)!;
    const noop = () => {};
    render(
      <MemoryRouter>
        <div data-ui="v2">
          <ListDetail target={t} fields={FIXTURE_DETAIL_FIELDS} today={FIXTURE_TODAY} desktop checked={false} cartFull={false} onCart={noop} faved={false} onFav={noop} onClose={noop} />
        </div>
      </MemoryRouter>,
    );
    // 앞쪽은 바로
    expect(screen.getByTestId('v2d-price')).toBeTruthy();
    await screen.findByTestId('v2d-ai');
    expect(screen.queryByTestId('v2d-lower-wait')).toBeNull();
    const order = ['v2d-price', 'v2d-cmp', 'v2d-zoning', 'v2d-brokers', 'v2d-check', 'v2d-ai'];
    const seen = [...document.querySelectorAll(order.map((id) => `[data-testid="${id}"]`).join(','))].map((e) => e.getAttribute('data-testid'));
    expect(seen.filter((x, i) => seen.indexOf(x) === i)).toEqual(order.filter((id) => seen.includes(id)));
    expect(seen).toContain('v2d-brokers');
  });
});
