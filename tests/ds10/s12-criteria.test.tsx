/**
 * DS10 S12(D543, PARITY D12) 판정 기준 보기 — 상세 머리 "n개 중 m개 맞아요"를 누르면(기본 접힘) 조건마다 한 줄(이름 · ✓ ✕ ? + 맞아요/아니에요/확인 불가).
 * 보충 3 #5: rules.yaml 숫자는 이 줄에 쓰지 않음(숫자 없음), 금지어 없음.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ListDetail from '../../src/app/v2/list/ListDetail';
import { resolveDetail } from '../../src/app/v2/list/detailModel';
import { compareRows, summaryCounts } from '../../src/app/v2/list/detailCompare';
import { FIXTURE_EXCLUDED, FIXTURE_ITEMS, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { plainDetail as D } from '../../src/copy/plainDetail';
import type { IntakeFields } from '../../src/domain/intakeStored';

const noop = () => {};
const at = '2026-11-30T00:00:00Z';
const fields = {
  use: { value: 'live', source: 'user', confirmed: true, at },
  cash_band: { value: 'c10', source: 'user', confirmed: true, at },
  property_types: { value: ['apartment'], source: 'user', confirmed: true, at },
  area_m2: { value: ['30'], source: 'user', confirmed: true, at },
} as unknown as IntakeFields;
const BANNED = ['추천', '점수', '순위', '도보', '걸어서', '호재', '수혜', '기대', '완공 예정'];

afterEach(cleanup);

describe('판정 기준 보기', () => {
  for (const id of ['fx-1', 'fx-6']) {
    it(`${id}: 기본 접힘 · 펼치면 조건 수 = n · 줄마다 기호와 맞아요/아니에요/확인 불가 · 숫자·금지어 없음`, () => {
      const target = resolveDetail(id, FIXTURE_ITEMS, FIXTURE_EXCLUDED, FIXTURE_ROWS)!;
      const rows = compareRows(target, fields);
      const { total, ok } = summaryCounts(rows);
      render(
        <MemoryRouter>
          <div data-ui="v2">
            <ListDetail target={target} fields={fields} today={FIXTURE_TODAY} desktop checked={false} cartFull={false} onCart={noop} faved={false} onFav={noop} onClose={noop} />
          </div>
        </MemoryRouter>,
      );
      const box = screen.getByTestId('v2d-criteria') as HTMLDetailsElement;
      expect(box.open).toBe(false);
      expect(screen.getByTestId('v2d-summary').textContent).toBe(D.summary(total, ok));
      fireEvent.click(screen.getByTestId('v2d-summary'));
      const lines = [...screen.getByTestId('v2d-criteria-rows').querySelectorAll('li')];
      expect(lines).toHaveLength(total);
      for (const li of lines) {
        const st = li.getAttribute('data-state') as 'ok' | 'no' | 'unknown';
        expect(li.querySelector('.pb-badge__mark')).not.toBeNull();
        expect(li.textContent).toContain(D.state[st]);
        expect(li.textContent, li.textContent ?? '').not.toMatch(/\d/);
        for (const w of BANNED) expect(li.textContent, w).not.toContain(w);
      }
      expect(lines.filter((l) => l.getAttribute('data-state') === 'ok')).toHaveLength(ok);
    });
  }
});
