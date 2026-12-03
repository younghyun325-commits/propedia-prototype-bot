/**
 * DS5-3 C 상세 박스 — 교통(역 두 곳 · 버스 · 자세히에 300m 안 정류장 수 · 2km 안 역 최대 6곳) · 생활(대형마트·병원·종합병원·공원, 일부만 있으면 '확인 불가 ?',
 * 하나도 없으면 박스 없음) · 지도 레이어(기본 꺼짐 · 줌 15 미만 안 보임) · 금지어.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { infoBoxes, lineText } from '../../src/app/v2/list/infoBoxes';
import { DEFAULT_LAYERS, LIFE_LAYER_IDS, LIST_LAYERS, layerDefaults } from '../../src/app/v2/list/listV2Model';
import { plainZoning } from '../../src/copy/plainZoning';
import { plainList } from '../../src/copy/plainList';
import { PRICE_GAP_TEXT } from '../../src/domain/priceGap';
import type { ComplexFactsFile } from '../../src/engine/facts/types';

const ROOT = path.resolve(__dirname, '..', '..');
const fact = (id: string, value: unknown, as_of = '2026-12-03') => ({ id, value, unit: '', source: 's', as_of, status: value === null ? 'unknown' : 'ok' });
const facts = (fs_: ReturnType<typeof fact>[]): ComplexFactsFile => ({ data_as_of: { transit: '2026-11-11' }, facts: fs_ }) as unknown as ComplexFactsFile;
const near = [
  { name: '대치', lines: ['3호선'], m: 362 },
  { name: '학여울', lines: ['3호선'], m: 465 },
  { name: '한티', lines: ['수인분당선'], m: 900 },
  { name: '도곡', lines: ['3호선', '수인분당선'], m: 1210 },
  { name: '선릉', lines: ['2호선'], m: 1500 },
  { name: '대모산입구', lines: ['수인분당선'], m: 1800 },
];
const full = facts([
  fact('transit.station.nearest', '대치'),
  fact('transit.station.dist_m', 362),
  fact('transit.station.line', '3호선'),
  fact('transit.stations.r2km', near),
  fact('life.bus.nearest', { name: '은마아파트', m: 120 }),
  fact('life.bus.r300.count', 4),
  fact('life.mart.nearest', { name: '이마트 역삼점', m: 1234 }),
  fact('life.hospital.r1km.count', 3),
  fact('life.hospital.general_nearest', { name: '강남세브란스병원', m: 999 }),
  fact('life.park.nearest', { name: '양재천', m: 1000 }),
]);
const box = (f: ComplexFactsFile, key: string) => infoBoxes({ facts: f, built: null, households: null, commuteMin: null }).find((b) => b.key === key);

describe('교통 박스', () => {
  it('역 두 곳 · 버스 · 직선거리 한 번 · 자세히 = 300m 안 정류장 + 2km 안 역 6곳', () => {
    const t = box(full, 'transit')!;
    expect(t.lines.map((l) => [l.label, lineText(l)])).toEqual([
      ['지하철', '대치역 362m (3호선)'],
      ['두 번째 역', '학여울역 465m (3호선)'],
      ['버스', '은마아파트 120m'],
    ]);
    expect(t.straight).toBe(true);
    expect(t.more!.map(lineText)).toEqual(['4곳', '6곳', '대치역 362m (3호선)', '학여울역 465m (3호선)', '한티역 900m (수인분당선)', '도곡역 1.2km (3호선)', '선릉역 1.5km (2호선)', '대모산입구역 1.8km (수인분당선)']);
  });
  it('자주 가는 곳이 있으면 넷째 줄', () => {
    const t = infoBoxes({ facts: full, built: null, households: null, commuteMin: 24 }).find((b) => b.key === 'transit')!;
    expect(t.lines.at(-1)).toMatchObject({ key: 'commute', value: '약 24분' });
  });
});

describe('생활 박스', () => {
  it('네 줄(대형마트 · 병원 1km 안 · 종합병원 · 공원) · 999m·1km 표기 · 직선거리 한 번 · 출처는 받은 날', () => {
    const l = box(full, 'life')!;
    expect(l.title).toBe('생활');
    expect(l.lines.map((x) => [x.label, lineText(x)])).toEqual([
      ['대형마트', '이마트 역삼점 1.2km'],
      ['병원', '1km 안 3곳'],
      ['종합병원', '강남세브란스병원 999m'],
      ['공원', '양재천 1km'],
    ]);
    expect(l.straight).toBe(true);
    expect(l.source).toContain('2026년 12월 기준');
  });
  it('일부만 있으면 빈 줄은 확인 불가 ?', () => {
    const l = box(facts([fact('life.mart.nearest', null), fact('life.hospital.r1km.count', 2), fact('life.hospital.general_nearest', null), fact('life.park.nearest', null)]), 'life')!;
    expect(l.lines.map(lineText)).toEqual(['확인 불가 ?', '1km 안 2곳', '확인 불가 ?', '확인 불가 ?']);
  });
  it('값이 하나도 없거나 생활 사실이 없으면 박스 없음', () => {
    expect(box(facts([fact('life.mart.nearest', null), fact('life.hospital.r1km.count', null), fact('life.hospital.general_nearest', null), fact('life.park.nearest', null)]), 'life')).toBeUndefined();
    expect(box(facts([fact('transit.station.nearest', '대치'), fact('transit.station.dist_m', 362)]), 'life')).toBeUndefined();
  });
  it('카드는 바꾸지 않음(카드 부품에 생활·버스 글 없음)', () => {
    const card = fs.readFileSync(path.join(ROOT, 'src', 'app', 'v2', 'list', 'PriceCard.tsx'), 'utf8');
    expect(card).not.toMatch(/life\.|대형마트|버스/);
  });
});

describe('지도 레이어', () => {
  it('버스·마트·병원·공원 레이어 = 기본 꺼짐(조건이 무엇이든)', () => {
    expect(LIFE_LAYER_IDS).toEqual(['bus', 'mart', 'hospital', 'park']);
    for (const id of LIFE_LAYER_IDS) {
      expect(LIST_LAYERS.some((l) => l.id === id)).toBe(true);
      expect(DEFAULT_LAYERS[id]).toBe(false);
      expect(layerDefaults({ must: { value: ['station_near', 'academy'], confirmed: true } } as never)[id]).toBe(false);
    }
  });
  it('줌 15 미만에서는 안 보임(레이어 minzoom = 15) · 점만(원 레이어)', () => {
    const map = fs.readFileSync(path.join(ROOT, 'src', 'app', 'v2', 'list', 'ListMap.tsx'), 'utf8');
    expect(map).toMatch(/export const LIFE_POINT_MINZOOM = 15;/);
    for (const id of ['bus', 'mart', 'hospital', 'park']) expect(map).toMatch(new RegExp(`${id}: \\{ url: '/data/gangnam/life/${id}\\.geojson'.*minzoom: LIFE_POINT_MINZOOM`));
    expect(map).toMatch(/minzoom: p\.minzoom/);
  });
  it('점 파일 4개가 있고 이름만 담음(주소·전화 없음)', () => {
    for (const id of ['bus', 'mart', 'hospital', 'park']) {
      const g = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'life', `${id}.geojson`), 'utf8')) as { features: { properties: Record<string, unknown> }[] };
      expect(g.features.length).toBeGreaterThan(0);
      for (const f of g.features) expect(Object.keys(f.properties).every((k) => k === 'name' || k === 'kind')).toBe(true);
    }
  });
});

describe('금지어', () => {
  const text = JSON.stringify([plainZoning.transit.bus, plainZoning.transit.second, plainZoning.transit.busNear, plainZoning.transit.near2km, plainZoning.life, plainZoning.box, plainList.layers, plainList.layersZoomNote, PRICE_GAP_TEXT]) +
    fs.readFileSync(path.join(ROOT, 'src', 'app', 'v2', 'list', 'infoBoxes.ts'), 'utf8') +
    fs.readFileSync(path.join(ROOT, 'src', 'app', 'v2', 'list', 'priceView.ts'), 'utf8');
  it('도보·걸어서·걷는·분 거리·추천·점수·순위 없음', () => {
    expect(text).not.toMatch(/도보|걸어서|걷는|분 거리|추천|점수|순위/);
  });
});
