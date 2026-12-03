/**
 * P60 §5 구역 카드 묶음: 모형을 받았으면 '추정·확인 전' 배지(확인 전) · 추정 모형 문장 · 출처(주소 있으면 새 탭 링크), 없으면(LOD0) 아무것도 없음.
 * §2·§6 도우미: add:massing 빈 틀은 주석이 있는 YAML이고 형식 검사를 통과, massing:overlay HTML은 배경 없이 그린다는 안내·점별 오차.
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { MassingFile } from '../src/data/massing';
import { MassingNote } from '../src/features/map/future/FutureCard';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { massingTemplate } from '../scripts/massing/add';
import { OVERLAY_NOTE_NO_BASEMAP, overlayHtml } from '../scripts/massing/overlay';
import { MassingYamlSchema } from '../scripts/massing/schema';
import { forbiddenIn } from '../src/lib/wording';

const ROOT = path.resolve(__dirname, '..');
const FX = path.join(ROOT, 'tests', 'fixtures', 'future-view');
const fixture = JSON.parse(fs.readFileSync(path.join(FX, 'out', 'massing', 'fixture-view-a.fixture.json'), 'utf8')) as MassingFile;

afterEach(() => {
  cleanup();
  useMapStore.setState({ massing: {} });
});

describe('P60 구역 카드 모형 묶음', () => {
  it('모형이 없으면(LOD0) 아무것도 그리지 않는다', () => {
    const { container } = render(<MassingNote project="fixture-view-a" />);
    expect(container.innerHTML).toBe('');
  });
  it('확인 전 모형: 배지 · 문장 · 출처(주소가 있으면 새 탭 링크)', () => {
    const withUrl: MassingFile = { ...fixture, sources: [...fixture.sources, { id: 's3', kind: 'site_plan', title: '시험 배치도', publisher: 'x', url: 'https://example.org/a', date: null }] };
    useMapStore.getState().addMassing(withUrl);
    render(<MassingNote project="fixture-view-a" />);
    expect(screen.getByTestId('massing-badge').textContent).toBe('추정·확인 전');
    expect(screen.getByTestId('massing-note-text').textContent).toBe('계획 도면을 보고 만든 추정 모형이에요. 실제와 다를 수 있어요.');
    const a = screen.getByTestId('massing-source-link');
    expect(a.getAttribute('href')).toBe('https://example.org/a');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toContain('noopener');
    expect(forbiddenIn(screen.getByTestId('massing-note').textContent ?? '')).toEqual([]);
  });
  it('P60-2 배치도가 고시보다 앞선 안이면(pre_notice) 출처 줄에 한 줄, 아니면 없음', () => {
    useMapStore.getState().addMassing({ ...fixture, sources: [{ ...fixture.sources[0]!, pre_notice: true }] });
    render(<MassingNote project="fixture-view-a" />);
    expect(screen.getByTestId('massing-pre-notice').textContent).toBe('배치도는 고시 이전 안일 수 있어요.');
    cleanup();
    useMapStore.setState({ massing: {} });
    useMapStore.getState().addMassing(fixture);
    render(<MassingNote project="fixture-view-a" />);
    expect(screen.queryByTestId('massing-pre-notice')).toBeNull();
  });
  it('확인된 모형은 배지 없음', () => {
    useMapStore.getState().addMassing({ ...fixture, confirmed: true, status: 'confirmed' });
    render(<MassingNote project="fixture-view-a" />);
    expect(screen.queryByTestId('massing-badge')).toBeNull();
    expect(screen.getByTestId('massing-note').getAttribute('data-confirmed')).toBe('1');
  });
});

describe('P60 도우미', () => {
  it('add:massing 빈 틀: 주석이 있고, 형식 검사를 통과한다(draft·확인 전)', () => {
    const t = massingTemplate('daechi-eunma', '2026-11-27');
    expect(t).toContain('# P60 계획 모형 기록');
    expect(t).toContain('_sources/daechi-eunma/');
    const y = MassingYamlSchema.parse(YAML.parse(t));
    expect(y).toMatchObject({ project: 'daechi-eunma', status: 'draft', confirmed: false, traced_on: '2026-11-27' });
  });
  it('massing:overlay: 배경 없이 그린다는 안내, 맞춘 점마다 오차, 원본 그림이 없으면 그림 없이', () => {
    const y = MassingYamlSchema.parse(YAML.parse(fs.readFileSync(path.join(FX, 'massing', 'fixture-view-a.yaml'), 'utf8')));
    const html = overlayHtml({ yaml: y, file: fixture, zone: null, parcels: [], imageHref: null, imageSize: null });
    expect(html).toContain(OVERLAY_NOTE_NO_BASEMAP);
    expect(OVERLAY_NOTE_NO_BASEMAP).toContain('배경 복구 뒤 다시 찍기');
    expect(html).toContain('원본 배치도 파일이 없어');
    expect((html.match(/<circle /g) ?? []).length).toBe(y.georef.control_points.length);
    expect(html).not.toContain('<image');
    const withImg = overlayHtml({ yaml: y, file: fixture, zone: null, parcels: [], imageHref: 'file:///x.png', imageSize: [1200, 1000] });
    expect(withImg).toContain('type="range"');
  });
  it('원본 그림·겹쳐 보기 HTML은 git 제외', () => {
    const gi = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
    expect(gi).toContain('data-src/manual/massing/_sources/');
    expect(gi).toContain('docs/review/massing-overlay/');
  });
});
