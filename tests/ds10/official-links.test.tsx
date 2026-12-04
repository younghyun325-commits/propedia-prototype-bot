/**
 * DS10 S6(D534) `원문 ↗`: 공식 도메인만 · 규제 문서 주소 = 저장소 원자료 · 사실 파일 정비사업 주소는 공식만 · 지도 고시 구역 짧은 라벨·카드(원문 링크 또는 원문 쪽 펼치기) ·
 * 깨진 링크 0(같은 출처 원문 쪽 그림은 파일이 있어야 함 — 바깥 주소는 verify에서 부르지 않고 D534에 손으로 확인한 날 기록).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LAND_PERMIT_APGUJEONG_DOC, REGULATION_DOCS, ZONING_SOURCE_URL, landPermitDocsFor, shortGosiLabel } from '../../src/domain/officialDocs';
import { LAND_PERMIT_SOURCES } from '../../src/domain/landPermitFacts';
import { isOfficialUrl } from '../../src/domain/officialUrl';
import OfficialLink from '../../src/app/v2/list/OfficialLink';
import { GOSI_FILES, gosiCardEl, gosiFeatures, parseSourcePage, resetGosiCardCache } from '../../src/app/v2/list/gosiCard';
import { redevView } from '../../src/app/v2/list/redevView';
import RedevBox from '../../src/app/v2/list/RedevBox';
import { plainZoning as Z } from '../../src/copy/plainZoning';

const ROOT = process.cwd();
const pub = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public', p.replace(/^\//, '')), 'utf8'));
const gosiPlain = pub('/data/gangnam/gosi-plain.json') as { docs: { doc_id: string; source_url: string | null }[] };
const manifest = pub('/data/pages/manifest.json') as { pages: { doc_id: string; page: number; path: string }[] };

afterEach(() => {
  vi.unstubAllGlobals();
  resetGosiCardCache();
});

describe('DS10 S6 원문 주소 표', () => {
  it('규제 문서 주소는 저장소 원자료와 같고 모두 공식 도메인', () => {
    const doc = (id: string) => gosiPlain.docs.find((d) => d.doc_id === id)!.source_url;
    // DS12-C C0-2(D597) 토지거래허가 기본 근거 = 국토교통부공고 제2025-1219호(강남구 게시 1075072), D5(1075080)는 압구정동 아파트지구 줄
    expect(REGULATION_DOCS['land-permit-seoul-apt'].url).toBe('https://www.gangnam.go.kr/board/B_000046/1075072/view.do?mid=ID05_0410');
    expect(LAND_PERMIT_APGUJEONG_DOC.url).toBe(doc('D5'));
    expect(REGULATION_DOCS['adjusted-area'].url).toBe(doc('D7'));
    const persona = pub('/data/persona-rules.json') as { rules: { id: string; sources: { url: string }[] }[] };
    // 사이트 상세(PermitBox)와 MCP(persona reg_land_permit 출처)가 같은 링크
    expect(persona.rules.find((r) => r.id === 'reg_land_permit')!.sources.map((s) => s.url)).toContain(REGULATION_DOCS['land-permit-seoul-apt'].url);
    expect(LAND_PERMIT_SOURCES.notice.url).toBe(REGULATION_DOCS['land-permit-seoul-apt'].url);
    expect(landPermitDocsFor('kapt:A13583507').map((d) => d.doc.url)).toEqual([REGULATION_DOCS['land-permit-seoul-apt'].url]);
    expect(persona.rules.find((r) => r.id === 'reg_speculation_area')!.sources.map((s) => s.url)).toContain(REGULATION_DOCS['overheated-district'].url);
    for (const d of [...Object.values(REGULATION_DOCS).map((x) => x.url), ZONING_SOURCE_URL]) expect(isOfficialUrl(d), d).toBe(true);
  });
  it('사실 파일의 정비사업 주소(이 단지·근처)는 공식 도메인만', () => {
    const dir = path.join(ROOT, 'public/data/gangnam/complex-facts');
    let n = 0;
    for (const f of fs.readdirSync(dir)) {
      const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { facts: { id: string; value: unknown }[] };
      const self = j.facts.find((x) => x.id === 'redev.self')?.value as { url?: string | null } | null | undefined;
      const near = (j.facts.find((x) => x.id === 'redev.near')?.value ?? []) as { url?: string | null }[];
      for (const u of [self?.url, ...near.map((x) => x.url)]) {
        if (!u) continue;
        n++;
        expect(isOfficialUrl(u), `${f} ${u}`).toBe(true);
      }
    }
    expect(n).toBeGreaterThan(0);
  });
  it('공식이 아니면 링크를 그리지 않음', () => {
    const { container, rerender } = render(<OfficialLink url="https://cafe.daum.net/x" />);
    expect(container.querySelector('a')).toBeNull();
    rerender(<OfficialLink url="https://www.gangnam.go.kr/x" testId="t" />);
    const a = screen.getByTestId('t') as HTMLAnchorElement;
    // DS10 S11(D540) 눈에는 ↗만, 이름(aria-label)·마우스 올림(title)은 "원문"
    expect(a.textContent).toBe('↗');
    expect(a.getAttribute('aria-label')).toBe('원문');
    expect(a.title).toBe('원문');
    expect(a.target).toBe('_blank');
    expect(a.rel).toContain('noopener');
  });
  it('개발 계획 박스: 근처 사업 줄에도 공식 주소가 있으면 원문 ↗', () => {
    const facts = {
      facts: [
        { id: 'redev.self', value: null, status: 'unknown' },
        { id: 'redev.near', value: [{ id: 'a', name: '은마아파트', kind: '재건축', stage: '건축 심의', m: 300, url: 'https://cleanup.seoul.go.kr/x' }, { id: 'b', name: '다른', kind: '재건축', stage: null, m: 500, url: 'https://blog.naver.com/x' }], status: 'ok', as_of: '2026-06-30' },
      ],
    } as never;
    render(<RedevBox view={redevView(facts)!} desktop />);
    expect(screen.getAllByTestId('v2d-redev-near-official')).toHaveLength(1);
  });
});

describe('DS10 S6 지도 고시·사업 구역', () => {
  const files = GOSI_FILES.map((u) => pub(u));
  const fc = gosiFeatures(files);
  it('짧은 라벨: 고시 = 위치·연장 뺌, 사업 = 짧은 이름', () => {
    expect(shortGosiLabel({ kind: 'regulation', name: '대치동 506 일대 개발행위허가 제한 연장' })).toBe('개발행위허가 제한');
    expect(shortGosiLabel({ kind: 'project', name: '긴 이름', short_name: '한양7차아파트 재건축' })).toBe('한양7차아파트 재건축');
    const d10 = fc.features.find((f) => f.properties.doc === 'D10')!;
    expect(d10.properties).toMatchObject({ kind: 'regulation', lbl: '개발행위허가 제한', from: '2026-04-01', to: '2028-04-01', page: 3 });
    expect(Z.gosi.period('2026-04-01', '2028-04-01')).toBe('2026.04.01 ~ 2028.04.01');
  });
  it('깨진 링크 0: 구역마다 공식 원문 주소가 있거나, 그 쪽 원문 그림 파일이 저장소에 있음', () => {
    expect(fc.features.length).toBeGreaterThan(0);
    for (const f of fc.features) {
      const p = f.properties as { doc: string; page: number | null };
      const url = gosiPlain.docs.find((d) => d.doc_id === p.doc)?.source_url ?? null;
      const page = manifest.pages.find((x) => x.doc_id === p.doc && x.page === p.page);
      expect(isOfficialUrl(url) || !!page, p.doc).toBe(true);
      if (!isOfficialUrl(url) && page) expect(fs.existsSync(path.join(ROOT, 'public', page.path)), page.path).toBe(true);
    }
    for (const pg of manifest.pages) expect(fs.existsSync(path.join(ROOT, 'public', pg.path)), pg.path).toBe(true);
  });
  it('parseSourcePage', () => {
    expect(parseSourcePage('D10 p03')).toEqual({ doc: 'D10', page: 3 });
    expect(parseSourcePage(null)).toEqual({ doc: null, page: null });
  });
  it('카드: 공식 주소가 없으면 원문 쪽 펼치기(카드 안 그림), 있으면 원문 ↗', async () => {
    vi.stubGlobal('fetch', (u: string) => Promise.resolve({ ok: true, json: () => Promise.resolve(u.includes('gosi-plain') ? gosiPlain : manifest) }));
    const el = gosiCardEl({ kind: 'regulation', name: '대치동 506 일대 개발행위허가 제한 연장', from: '2026-04-01', to: '2028-04-01', doc: 'D10', page: 3 }, () => undefined);
    document.body.append(el);
    await vi.waitFor(() => expect(el.querySelector('[data-testid="v2l-gosi-preview"]')).not.toBeNull());
    expect(el.querySelector('[data-testid="v2l-gosi-period"]')!.textContent).toBe('2026.04.01 ~ 2028.04.01');
    expect(el.querySelector('img')).toBeNull(); // 펼치기 전에는 그림을 받지 않음
    fireEvent.click(el.querySelector('[data-testid="v2l-gosi-preview"]')!);
    const img = el.querySelector('img')!;
    expect(img.hidden).toBe(false);
    fireEvent.click(el.querySelector('[data-testid="v2l-gosi-preview"]')!);
    expect(img.hidden).toBe(true);
    expect(img.getAttribute('src')).toBe('/data/pages/D10/p003.jpg');
    resetGosiCardCache();
    const el2 = gosiCardEl({ kind: 'regulation', name: '조정대상지역', doc: 'D7', page: 1 }, () => undefined);
    document.body.append(el2);
    await vi.waitFor(() => expect(el2.querySelector('[data-testid="v2l-gosi-official"]')).not.toBeNull());
    expect((el2.querySelector('[data-testid="v2l-gosi-official"]') as HTMLAnchorElement).href).toBe(REGULATION_DOCS['adjusted-area'].url);
  });
});
