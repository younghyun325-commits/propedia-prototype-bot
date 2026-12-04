/**
 * DS11 T0(D578): 확인된 조건 없이 단지 주소(`/list?c=&d=1` — `/complex/:id`가 넘기는 곳)로 들어오면 그 단지 상세를 연다.
 * 조건과 상관없는 사실(이름·동·가격)은 보이고, n/m·예산 줄 자리는 안내 한 줄 + [조건 넣기]. 없는 id면 `/list` 빈 화면 + "찾는 단지가 없어요".
 * 조건이 있는 사람은 그대로(n/m 요약), 개인 돈 값은 주소에 없다.
 */
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { FIXTURE_DETAIL_FIELDS, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { plainDetail as D } from '../../src/copy/plainDetail';
import { plainList as L } from '../../src/copy/plainList';
import { newDetailHref } from '../../src/app/v2/ComplexGate';
import { clearAllState } from '../../src/dev/presets';
import type { IntakeFields } from '../../src/domain/intakeStored';

const state = vi.hoisted(() => ({ fields: {} as Record<string, unknown> }));
vi.mock('../../src/app/listup/useListup', async (orig) => {
  const real = await orig<typeof import('../../src/app/listup/useListup')>();
  return {
    ...real,
    useListupView: () => ({
      fields: state.fields,
      load: { status: 'ready', data: { master: { complexes: [...FIXTURE_ROWS.values()], built_at: FIXTURE_TODAY } } },
      retry: () => {},
      money: null,
    }),
    useListupResult: () => null,
  };
});
// 상세 아래쪽 덩어리·사실 파일은 이 시험 밖(받지 않음)
const { default: ListV2 } = await import('../../src/app/v2/list/ListV2');

const seen = { path: '', search: '' };
function Loc() {
  const l = useLocation();
  useEffect(() => {
    seen.path = l.pathname;
    seen.search = l.search;
  }, [l.pathname, l.search]);
  return null;
}
const show = (entry: string) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <div data-ui="v2">
        <ListV2 />
      </div>
      <Loc />
    </MemoryRouter>,
  );

beforeEach(() => {
  clearAllState();
  state.fields = {};
  vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('DS11 T0 조건 없이 단지 주소로 들어옴', () => {
  it('있는 id → 상세 제목에 단지 이름 · 동 · 가격 · n/m 자리에 안내 한 줄 + 조건 넣기 · 예산 줄 없음', async () => {
    const row = FIXTURE_ROWS.get('fx-1')!;
    show(newDetailHref(row.url_id));
    expect((await screen.findByTestId('v2d-title')).textContent).toContain(row.name);
    expect(screen.getByTestId('v2-detail').textContent).toContain(row.dong_name);
    expect(screen.getByTestId('v2d-nocond').textContent).toContain(D.noCond);
    expect(screen.getByTestId('v2d-nocond-start').getAttribute('href')).toBe('/start');
    expect(screen.queryByTestId('v2d-summary')).toBeNull();
    expect(screen.queryByTestId('v2d-afford')).toBeNull();
    expect(screen.getByTestId('v2d-price')).toBeTruthy();
    expect(screen.queryByTestId('list-v2-empty')).toBeNull();
  });
  it('없는 id → `/list` 빈 화면 + "찾는 단지가 없어요"', async () => {
    show('/list?c=no-such-complex&d=1');
    expect((await screen.findByTestId('v2l-missing-nocond')).textContent).toBe(L.missingNoCond);
    expect(screen.getByTestId('list-v2-empty')).toBeTruthy();
    expect(seen.path).toBe('/list');
    expect(seen.search).toBe('');
  });
  it('모양이 틀린 옛 주소(newDetailHref → c=-)도 같음', async () => {
    show(newDetailHref('../bad id'));
    expect(await screen.findByTestId('v2l-missing-nocond')).toBeTruthy();
  });
  it('조건 없이 그냥 `/list` → 빈 화면(안내 줄 없음)', async () => {
    show('/list');
    expect(await screen.findByTestId('list-v2-empty')).toBeTruthy();
    expect(screen.queryByTestId('v2l-missing-nocond')).toBeNull();
  });
  it('조건이 있는 사람 → 조건 없음 상세를 쓰지 않음(기존 흐름)', async () => {
    state.fields = FIXTURE_DETAIL_FIELDS as unknown as Record<string, unknown>;
    show(newDetailHref(FIXTURE_ROWS.get('fx-1')!.url_id));
    expect(await screen.findByTestId('list-v2-loading')).toBeTruthy();
    expect(screen.queryByTestId('v2d-nocond')).toBeNull();
    expect(screen.queryByTestId('list-v2-empty')).toBeNull();
  });
  it('개인 돈 값은 주소에 없음 — 넘기는 주소는 c·d 둘뿐', () => {
    const href = newDetailHref('kapt:A13583507');
    const q = new URLSearchParams(href.split('?')[1]);
    expect([...q.keys()].sort()).toEqual(['c', 'd']);
    expect(href).not.toMatch(/cash|money|income|loan|억|만원/);
  });
  it('필드 형이 IntakeFields', () => {
    const f: IntakeFields = FIXTURE_DETAIL_FIELDS;
    expect(f).toBeTruthy();
  });
});
