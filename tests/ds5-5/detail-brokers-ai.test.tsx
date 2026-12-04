/**
 * DS5-5 A — 새 상세 "근처 중개사무소"(D503: 이름·직선거리·전화만, 대표자명 없음, 가까운 순만, 추천 없음)와
 * "이 단지를 내 AI에게 물어보기"(D504: 단지 이름·id만 — 내 조건·돈 값 없음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BrokersBody from '../../src/app/v2/list/BrokersBody';
import { BROKER_BOX_FIRST, BROKER_BOX_MAX, brokerBoxRows } from '../../src/app/v2/list/brokerBox';
import { askAiLinkText, askCompareText, askCondNames } from '../../src/app/v2/list/askAiLink';
import ListDetail from '../../src/app/v2/list/ListDetail';
import { resolveDetail } from '../../src/app/v2/list/detailModel';
import { FIXTURE_EXCLUDED, FIXTURE_ITEMS, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { plainDetail as D } from '../../src/copy/plainDetail';
import type { IntakeFields } from '../../src/domain/intakeStored';
import { telHref as telHrefNew } from '../../src/data/brokerPhone';
import { telHref as telHrefOld } from '../../src/data/brokers';

const ROOT = path.resolve(__dirname, '../..');
const pub = (rel: string) => path.join(ROOT, 'public', rel.replace(/^\//, ''));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const BANNED = ['추천', '점수', '순위', '도보', '걸어서', '대표'];

describe('brokerBoxRows(순수)', () => {
  const b = (id: string, lon: number | null, extra: Partial<{ bjd_code: string; pnu: string | null; phone: string | null }> = {}) => ({
    id,
    name: `사무소${id}`,
    phone: '02-555-0000',
    bjd_code: '1168010600',
    pnu: null,
    lon,
    lat: lon === null ? null : 37.5,
    ...extra,
  });
  const row = { bjd_code: '1168010600', pnu_list: ['1168010600100100000'], center: { lat: 37.5, lng: 127.0 } };
  it('가까운 순만 · 거리 모르는 곳 뺌 · 최대 10곳 · 줄 칸은 이름·거리·전화·tel만', () => {
    const list = [b('far', 127.01), b('near', 127.001), b('nodist', null), ...Array.from({ length: 12 }, (_, i) => b(`m${i}`, 127.002 + i * 0.0005))];
    const rows = brokerBoxRows(row, list, {});
    expect(rows.length).toBe(BROKER_BOX_MAX);
    expect(rows[0]!.id).toBe('near');
    expect(rows.some((r) => r.id === 'nodist')).toBe(false);
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.m).toBeGreaterThanOrEqual(rows[i - 1]!.m);
    for (const r of rows) expect(Object.keys(r).sort()).toEqual(['id', 'm', 'name', 'phone', 'tel']);
    expect(rows[0]!.tel).toBe('tel:025550000');
  });
  it('다른 동(맞닿지 않음)은 넣지 않고, 맞닿은 동은 넣음', () => {
    const list = [b('other', 127.001, { bjd_code: '1168010300' }), b('adj', 127.002, { bjd_code: '1168010500' })];
    expect(brokerBoxRows(row, list, { '1168010600': ['1168010500'] }).map((r) => r.id)).toEqual(['adj']);
  });
  it('단지 점이 없으면 빈 목록', () => {
    expect(brokerBoxRows({ ...row, center: null }, [b('x', 127.001)], {})).toEqual([]);
  });
});

describe('새 상세 전용 telHref = brokers.ts telHref(같은 규칙 복사본)', () => {
  it('표본 번호·실제 자료 전화 칸 모두 같은 결과', () => {
    const file = JSON.parse(fs.readFileSync(pub('/data/gangnam/brokers.json'), 'utf8')) as { brokers: { phone: string | null }[] };
    const samples = ['02-555-0000', '557-7677(15.06.22.변경)', '010-1234-5678, 02-3456-7890', '번호 없음', null, ...file.brokers.map((b) => b.phone)];
    for (const p of samples) expect(telHrefNew(p), String(p)).toBe(telHrefOld(p));
  });
});

describe('BrokersBody(실제 자료 — 은마)', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async (u: string) => new Response(fs.readFileSync(pub(String(u))), { status: 200, headers: { 'content-type': 'application/json' } })));
  });
  it('처음 4줄 · 자세히로 10줄 · 대표자명·추천 없음 · 전화 버튼 이름 붙음', async () => {
    const master = JSON.parse(fs.readFileSync(pub('/data/gangnam/complex-master.json'), 'utf8')) as { complexes: { name: string; bjd_code: string; pnu_list: string[]; center: { lat: number; lng: number } | null }[] };
    const eunma = master.complexes.find((c) => c.name === '은마')!;
    const detail = JSON.parse(fs.readFileSync(pub('/data/gangnam/brokers-detail.json'), 'utf8')) as { fields: string[] };
    expect(detail.fields).not.toContain('rep_name'); // 공개 상세 파일에도 대표자 칸 없음(D7)
    render(
      <div data-ui="v2">
        <BrokersBody row={eunma} />
      </div>,
    );
    const rowsEl = await screen.findAllByTestId('v2d-broker-row');
    expect(rowsEl).toHaveLength(BROKER_BOX_FIRST);
    expect(screen.getByTestId('v2d-brokers-sort').textContent).toBe(D.brokers.sort);
    fireEvent.click(screen.getByTestId('v2d-brokers-more'));
    const all = screen.getAllByTestId('v2d-broker-row');
    expect(all.length).toBe(BROKER_BOX_MAX);
    const m = all.map((li) => {
      const t = li.querySelector('.v2d-fact__value')!.textContent!;
      return t.endsWith('km') ? Number(t.slice(0, -2)) * 1000 : Number(t.slice(0, -1));
    });
    for (let i = 1; i < m.length; i++) expect(m[i]).toBeGreaterThanOrEqual(m[i - 1]!);
    const text = screen.getByTestId('v2d-brokers-body').textContent ?? '';
    for (const w of BANNED) expect(text).not.toContain(w);
    for (const a of screen.getAllByTestId('v2d-broker-tel')) {
      expect(a.getAttribute('href')).toMatch(/^tel:\d+$/);
      expect(a.getAttribute('aria-label')).toMatch(/에 전화하기$/);
    }
  });
});

describe('내 AI에게 물어보기', () => {
  // DS10 S10(D539): D504 "이름·id만"을 바꿈 — 질문 한 줄 + 이름·id + 목적 + 조건 이름(돈 제외). 돈 값·가격(예산) 조건은 여전히 없음
  it('글 = 질문 한 줄 + 단지 이름·id + 목적 + 조건 이름(돈 제외) + 연결 주소', () => {
    const t = askAiLinkText({ name: '은마', cxId: 'kapt:A13583507', mcp: 'https://example.test/api/mcp', purpose: 'move_up', conds: askCondNames([{ id: 'price_margin', state: 'met' }, { id: 'station_near', state: 'met' }, { id: 'large_complex', state: 'no_threshold' }]) });
    expect(t).toContain('"은마"');
    expect(t).toContain('kapt:A13583507');
    expect(t).toContain('move_up');
    expect(t).toContain('역 거리');
    expect(t).not.toContain('가격');
    expect(t).not.toContain('세대 수');
    expect(t).not.toMatch(/억|만 ?원|예산|소득|대출|현금|가진 돈/);
    // 목적·조건이 없으면 그 줄 없음
    expect(askAiLinkText({ name: '은마', cxId: 'kapt:A13583507', mcp: 'x' })).not.toMatch(/내 목적:|내 조건\(/);
  });
  it('담은 단지 비교 글: 이름·id 전부 + compare_complexes + 돈 값 없음', () => {
    const t = askCompareText({ items: [{ name: '은마', cxId: 'kapt:A13583507' }, { name: '래미안', cxId: 'kapt:A1' }], mcp: 'x', purpose: 'first_home', conds: ['역 거리'] });
    expect(t).toContain('compare_complexes');
    expect(t).toContain('["kapt:A13583507","kapt:A1"]');
    expect(t).not.toMatch(/억|만 ?원|예산|소득|대출|현금|가진 돈/);
  });
  it('상세 맨 아래 링크 → 복사한 글에 내 조건·돈 값이 들어가지 않음', async () => {
    const writes: string[] = [];
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: async (s: string) => void writes.push(s) } });
    const fields = {
      use: { value: 'live', source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
      cash_band: { value: 'c9', source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
      income_band: { value: 'i3', source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
    } as unknown as IntakeFields;
    const t = resolveDetail('fx-1', FIXTURE_ITEMS, FIXTURE_EXCLUDED, FIXTURE_ROWS)!;
    const noop = () => {};
    render(
      <MemoryRouter>
        <div data-ui="v2">
          <ListDetail target={t} fields={fields} today={FIXTURE_TODAY} desktop checked={false} cartFull={false} onCart={noop} faved={false} onFav={noop} onClose={noop} />
        </div>
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByTestId('v2d-ai-link'));
    expect((await screen.findByTestId('v2d-ai-status')).textContent).toBe(D.ai.copied);
    expect(writes).toHaveLength(1);
    const w = writes[0]!;
    expect(w).toContain(t.row!.name);
    expect(w).not.toMatch(/c9|i3|억|예산|소득|대출|현금|live|실거주/);
  });
});
