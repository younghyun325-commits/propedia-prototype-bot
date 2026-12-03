/**
 * P63-0 §3 '확인 전' 배지가 관문 확인 필드로 사라지는지(시험용 자료를 주입 — 실제 자료는 그대로). 관문마다 하나 이상, 사업 둘 이상 관문(H-61·H-59)은 사업별로.
 * 관문이 풀려도 남아야 하는 표시(추정 모형 문장·배치도 버전·계획 단계·조감도 초안 문장)도 같이 본다. 목록은 docs/review/BADGE_INVENTORY.md.
 * H-52·H-60은 모듈 상수·용어 목록을 바꿔야 해서 tests/p63-badges-mocked.test.tsx, H-12는 화면 배지가 없다(배포 연결 관문).
 */
import fs from 'node:fs';
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import SourceCard from '../src/components/media/SourceCard';
import { MassingNote } from '../src/features/map/future/FutureCard';
import { useMapStore } from '../src/features/map/state/useMapStore';
import type { MassingFile } from '../src/data/massing';
import { regulationText, UNVERIFIED_BADGE } from '../src/lib/regulationText';
import { regulationById, type RegulationsFile } from '../src/data/regulations';
import { orderedRules, summaryTemplateOf } from '../src/domain/purposeView';
import type { PersonaRulesFile } from '../src/data/personaRules';
import { applyRefLayerSwitch, applyWmsSwitch, type Manifest } from '../src/features/map/api/map';

afterEach(() => {
  cleanup();
  act(() => useMapStore.setState({ massing: {} }));
});

const readJson = <T,>(p: string) => JSON.parse(fs.readFileSync(p, 'utf8')) as T;

describe('P63-0 배지 — 관문을 풀면 사라짐', () => {
  it('H-59 조감도: 기록마다 confirmed를 따른다(확인 1 · 확인 전 1), 초안 문장은 남음', () => {
    const base = { org: '서울특별시 정비사업 정보몽땅', date: null, url: 'https://cleanup.seoul.go.kr/x', rights: 'link_only' as const, rendering: true };
    render(
      <div>
        <div data-testid="a"><SourceCard src={{ ...base, title: '은마', confirmed: true }} /></div>
        <div data-testid="b"><SourceCard src={{ ...base, title: '도곡', confirmed: false }} /></div>
      </div>,
    );
    expect(within(screen.getByTestId('a')).queryByTestId('media-source-unconfirmed')).toBeNull();
    expect(within(screen.getByTestId('b')).getByTestId('media-source-unconfirmed').textContent).toBe('확인 전');
  });
  it('H-61 계획 모형: 사업마다 confirmed를 따른다, 추정 모형 문장·배치도 버전·계획 단계 줄은 남음', () => {
    const real = readJson<MassingFile>('public/data/massing/dogok-gaepo-hanshin.json');
    // P63-2d: 실제 도곡 파일은 일괄 승인으로 confirmed — b는 확인 전 사본
    expect(real.confirmed).toBe(true);
    act(() => useMapStore.setState({ massing: { a: { ...real, project: 'a', confirmed: true, status: 'confirmed' }, b: { ...real, project: 'b', confirmed: false, status: 'draft' } } as never }));
    render(
      <div>
        <div data-testid="a"><MassingNote project="a" /></div>
        <div data-testid="b"><MassingNote project="b" /></div>
      </div>,
    );
    const a = within(screen.getByTestId('a'));
    expect(a.queryByTestId('massing-badge')).toBeNull();
    expect(a.getByTestId('massing-note-text').textContent).toContain('추정 모형');
    // P63-2d D265: 도곡은 모형 최고층(35) < 고시 최고층(49) → 고시 숫자를 넣은 문장
    expect(a.getByTestId('massing-pre-notice').textContent).toBe('고시(49층·170 m·792세대)보다 낮은 이전 안 기준 모형이에요.');
    expect(a.getByTestId('massing-plan-stage').textContent).toBe('계획 단계를 확인하지 못했어요.');
    expect(within(screen.getByTestId('b')).getByTestId('massing-badge').textContent).toBe('추정·확인 전');
  });
  it('H-53 규제: verified true면 배지 없음(문장은 그대로)', () => {
    const file = readJson<RegulationsFile>('public/data/regulations.json');
    for (const r of file.regulations) {
      // P63-2d H-53: 실제 파일은 일괄 승인으로 배지 없음, 확인 전 사본이면 배지
      expect(regulationText(r, 'inspector', '2026-11-28').badge).toBeNull();
      const draft = { ...r, verified: false, verifiedOn: undefined, verifiedBy: undefined } as typeof r;
      expect(regulationText(draft, 'inspector', '2026-11-28').badge).toBe(UNVERIFIED_BADGE);
      const ok = regulationText({ ...r, verified: true, verifiedOn: '2026-11-28', verifiedBy: '영현' } as typeof r, 'inspector', '2026-11-28');
      expect(ok.badge).toBeNull();
    }
    expect(regulationById(file, 'adjusted-area')).toBeTruthy();
  });
  it('H-57 목적별 규칙: 규칙 verified true면 요약·규칙 줄의 확인 전이 사라짐', () => {
    const real = readJson<PersonaRulesFile>('public/data/persona-rules.json');
    // P63-2d H-57: 실제 파일은 일괄 승인으로 확인 — 실제 파일로도 확인 전이 없음을 보고, 배지 규칙은 확인 전 사본으로
    const realItems = orderedRules('remote_investor', new Map([['reg_land_permit', { line: '토지거래허가 대상', note: null }]]) as never, real, (x) => x);
    expect(realItems.every((i) => i.verified)).toBe(true);
    const file = { ...real, rules: real.rules.map((r) => ({ ...r, verified: false })) };
    const applicable = new Map([
      ['reg_land_permit', { line: '토지거래허가 대상', note: null }],
      ['tax_acquisition_count', { line: '취득세', note: null }],
    ]) as never;
    const items = orderedRules('remote_investor', applicable, file, (x) => x);
    expect(items.every((i) => !i.verified)).toBe(true);
    const fit = { status: 'green', items: [] } as never;
    expect(summaryTemplateOf('remote_investor', fit, items, 'jeonse')!.unverified).toBe(true);
    const ok = { ...file, rules: file.rules.map((r) => ({ ...r, verified: true })) };
    const items2 = orderedRules('remote_investor', applicable, ok, (x) => x);
    expect(items2.every((i) => i.verified)).toBe(true);
    expect(summaryTemplateOf('remote_investor', fit, items2, 'jeonse')!.unverified).toBe(false);
  });
  it('H-07 WMS: 시험 그림이 통과하면 공식 참고 3종이 ready(준비 중이 아님)', () => {
    const man = applyRefLayerSwitch(readJson<Manifest>('public/data/map/manifest.json'));
    const ids = ['ref-zoning', 'ref-district', 'ref-cadastral'];
    const st = (m: Manifest) => m.layers.filter((l) => ids.includes(l.id)).map((l) => l.status);
    expect(st(applyWmsSwitch(man, 'pending', true)).every((s) => s !== 'ready')).toBe(true);
    expect(st(applyWmsSwitch(man, 'ready', true))).toEqual(['ready', 'ready', 'ready']);
  });
});
