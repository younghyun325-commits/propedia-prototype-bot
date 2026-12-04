/**
 * DS10 S12-4 남은 기능 — 조건 링크(돈 칸 없음·목적·왕복, D570) · 돈 계산 더 보기 표(D571) · 내 결과 설정·말 풀이·목록 파일(D568) ·
 * 옛 주소 안내 자리(D569) · 연결 코드는 누를 때만 요청(D573) · `내 조건 n/m` 칩(D574).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readConditionLink } from '../../src/domain/conditionLink';
import { intakeToLinkEntries, linkEntriesToIntakePuts } from '../../src/domain/linkIntake';
import type { IntakeFields } from '../../src/domain/intakeStored';
import { mixRows, profileShareLink } from '../../src/app/v2/ProfileTools';
import { requestsCsv } from '../../src/app/v2/req/MeTools';
import { glossaryMatches } from '../../src/app/v2/req/GlossaryList';
import ConnectCodeV2 from '../../src/app/v2/ConnectCodeV2';

const ROOT = path.resolve(__dirname, '../..');
const at = '2026-12-04T00:00:00.000Z';
const fields = {
  use: { value: 'live', source: 'user', confirmed: true, at },
  property_types: { value: ['apartment'], source: 'llm', confirmed: false, at },
  area_m2: { value: { min: 82.5, max: 115.5 }, source: 'user', confirmed: true, at },
  must: { value: ['station_near'], source: 'user', confirmed: true, at },
  cash_band: { value: 'c10_15', source: 'user', confirmed: true, at },
  loan: { value: true, source: 'user', confirmed: true, at },
  income_band: { value: 'i1_2', source: 'user', confirmed: true, at },
} as unknown as IntakeFields;

describe('조건 링크(D570)', () => {
  it('돈 칸은 들어가지 않고, 다시 읽으면 같은 네 칸', () => {
    const e = intakeToLinkEntries(fields);
    expect(Object.keys(e).sort()).toEqual(['listing.assetTypes', 'listing.use', 'pref.station_near', 'regions.band']);
    const url = profileShareLink('https://example.test', fields, 'first_home');
    expect(url).toMatch(/^https:\/\/example\.test\/import#c=2\./);
    expect(url).toContain('&purpose=first_home');
    for (const w of ['c10_15', 'i1_2', 'cash', 'income', 'loan']) expect(decodeURIComponent(url)).not.toContain(w);
    const r = readConditionLink(url);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.link.purpose).toBe('first_home');
    const puts = Object.fromEntries(linkEntriesToIntakePuts(r.link.entries).map((p) => [p.key, p.value]));
    expect(puts.use).toBe('live');
    expect(puts.property_types).toEqual(['apartment']);
    expect(puts.area_m2).toEqual({ min: 82.5, max: 115.5 });
    expect(puts.must).toEqual(['station_near']);
  });
  it('목적이 아직 안 정함이면 싣지 않음', () => {
    expect(profileShareLink('https://example.test', fields, 'unset')).not.toContain('purpose=');
  });
});

describe('돈 계산 더 보기(D571)', () => {
  it('대출 0~전부 다섯 줄, 0이면 매달 0, 금리 없으면 빈 표', () => {
    const rows = mixRows(40000, 4.5);
    expect(rows.map((r) => r.loanMan)).toEqual([0, 10000, 20000, 30000, 40000]);
    expect(rows[0]!.monthlyMan).toBe(0);
    expect(rows[4]!.monthlyMan).toBeGreaterThan(rows[2]!.monthlyMan);
    expect(mixRows(0, 4.5)).toEqual([]);
  });
});

describe('내 결과 도구(D568)', () => {
  it('목록 파일: BOM + 머리 + 줄, 돈·전화 칸 없음', () => {
    const csv = requestsCsv([{ id: 'r1', status: 'done', created_at: '2026-12-01T03:00:00Z', count: 2 }]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('요청 번호,상태,요청 날짜,단지 수');
    expect(csv).toContain('r1,');
    expect(csv).not.toMatch(/원|010-/);
  });
  it('말 풀이: 찾기 · 금지어 줄 없음', () => {
    expect(glossaryMatches('').length).toBeGreaterThan(20);
    expect(glossaryMatches('LTV').some((e) => e.term === 'LTV')).toBe(true);
    for (const e of glossaryMatches('')) for (const w of ['추천', '점수', '순위', '도보', '걸어서', '호재']) expect(`${e.term}${e.short}`).not.toContain(w);
  });
});

describe('연결 코드(D573)', () => {
  it('그리기만 하면 요청 0, 누르면 켜졌는지 묻고 꺼져 있으면 한 줄', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ enabled: false }), { status: 200 }));
    vi.stubGlobal('fetch', f);
    render(
      <div data-ui="v2">
        <ConnectCodeV2 onReceived={() => {}} />
      </div>,
    );
    expect(f).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('import-connect-code-issue'));
    await waitFor(() => expect(screen.getByTestId('import-connect-code-off')).toBeTruthy());
    expect(f).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

describe('자리', () => {
  const src = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
  it('옛 주소 안내는 새 화면 입구에, `내 조건` 칩은 목록 위에, 도구는 늦게 받음', () => {
    expect(src('src/app/v2/V2Pages.tsx')).toContain('<LegacyHostNotice />');
    expect(src('src/app/v2/V2Pages.tsx')).toMatch(/isLegacyHost\(window\.location\.hostname\) &&/);
    // DS12-A(D585) 지도 위 `조건 n/m` 칩은 뺌 — 조건은 상단바 "조건 입력/수정"·좁은 창 조건 알약(`/profile`)
    expect(src('src/app/v2/list/ListV2.tsx')).not.toContain('data-testid="v2l-cond-chip"');
    expect(src('src/app/v2/list/ListV2.tsx')).toMatch(/<Link to="\/profile" className="v2l-mpill"/);
    expect(src('src/app/v2/ProfileV2.tsx')).toMatch(/lazy\(\(\) => import\('\.\/ProfileTools'\)\)/);
    expect(src('src/app/v2/req/MeV2.tsx')).toMatch(/lazy\(\(\) => import\('\.\/MeTools'\)\)/);
    expect(src('src/app/v2/ImportV2.tsx')).toMatch(/lazy\(\(\) => import\('\.\/ConnectCodeV2'\)\)/);
  });
});
