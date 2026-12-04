/**
 * DS5-1 F 상세 정보 박스: zoningForBuyers 13 → 5 · 괄호 없음 · 접함 표시 · 정보 박스 줄 형식(직선거리 한 번, 출처는 ⓘ/아래 작은 줄만) ·
 * 값 없음 '확인 불가 ?' · 박스 전체 없으면 숨김 · 지도에 같이 보기 기본값 표.
 */
import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ListV2View } from '../../src/app/v2/list/ListV2';
import { FIXTURE_EXCLUDED, FIXTURE_FIELDS, FIXTURE_ITEMS, FIXTURE_RELAX, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { LAYER_DEFAULT_RULES, LAYERS_KEY, layerDefaults, parseLayers } from '../../src/app/v2/list/listV2Model';
import { builtText, plainList as L } from '../../src/copy/plainList';
import { zoningForBuyers, ZONING_ALLOWLIST } from '../../src/domain/zoningForBuyers';
import { infoBoxes, shortSchool, INFO_BOX_MAX_LINES } from '../../src/app/v2/list/infoBoxes';
import { plainZoning as Z, asOfMonth, sourceLine } from '../../src/copy/plainZoning';
import { zonesOf } from '../../src/app/v2/list/ZoningBody';
import { BANNED_WORDS } from '../../src/copy/glossary';

/** 영현 님 예시 원자료 13개(괄호 = 원자료 relation) */
export const ZONING_SAMPLE = [
  ['대공방어협조구역', '포함'],
  ['상대보호구역', '저촉'],
  ['도시지역', '포함'],
  ['일반상업지역', '접함'],
  ['과밀억제권역', '포함'],
  ['토지거래계약에관한허가구역', '포함'],
  ['건축선', '저촉'],
  ['제2종일반주거지역', '접함'],
  ['정비구역', '포함'],
  ['공원', '접함'],
  ['가로구역별 최고높이 제한지역', '접함'],
  ['광로3류', '접함'],
  ['제3종일반주거지역', '포함'],
].map(([name, relation]) => ({ name: name!, relation: relation! }));

describe('zoningForBuyers', () => {
  it('영현 님 예시 13개 → 정확히 5개(괄호 없음)', () => {
    const rows = zoningForBuyers(ZONING_SAMPLE);
    expect(rows.map((r) => r.label)).toEqual(['제3종일반주거지역', '과밀억제권역', '토지거래허가구역', '정비구역', '최고높이 제한지역']);
    for (const r of rows) expect(r.label).not.toMatch(/[()]|포함|저촉|접함/);
    // 최고높이는 접함이어도 남고 경계 표시, 나머지는 포함
    expect(rows.map((r) => r.edge)).toEqual([false, false, false, false, true]);
  });
  it('허용 목록 밖·접함만인 용도지역은 버리고, 같은 이름은 한 번', () => {
    expect(zoningForBuyers([{ name: '제2종일반주거지역', relation: '접함' }, { name: '공원', relation: '포함' }])).toEqual([]);
    expect(zoningForBuyers([{ name: '정비구역', relation: '접함' }, { name: '정비구역', relation: '포함' }])).toEqual([{ label: '정비구역', key: 'redevelop', edge: false }]);
    expect(zoningForBuyers([{ name: '과밀억제권역', relation: '접함' }])).toEqual([]);
    expect(zoningForBuyers([{ name: '투기과열지구', relation: null }]).map((r) => r.label)).toEqual(['투기과열지구']);
    expect(ZONING_ALLOWLIST.length).toBe(10);
  });
  it('설명은 키마다 2~3문장, 금지어 없음, 숫자 없음(기준은 확인 전)', () => {
    for (const r of ZONING_ALLOWLIST) {
      const t = Z.zoningExplain[r.key];
      const n = t.split(/(?<=요\.)\s*/).filter(Boolean).length;
      expect(n, r.key).toBeGreaterThanOrEqual(2);
      expect(n, r.key).toBeLessThanOrEqual(3);
      expect(t).not.toMatch(/\d/);
      for (const w of BANNED_WORDS) expect(t).not.toContain(w);
    }
  });
  it('응답 모양 읽기', () => {
    expect(zonesOf({ status: 'ok', land: { zones: [{ name: '정비구역', relation: '포함', registered_on: null }] } })).toEqual([{ name: '정비구역', relation: '포함' }]);
    expect(zonesOf({ status: 'unavailable' })).toBeNull();
  });
});

const facts = (o: Record<string, unknown>) => ({ data_as_of: { education: '2026-10-01', transit: '2026-11-11', kapt_detail: '2026-12-01' }, facts: Object.entries(o).map(([id, value]) => ({ id, value })) }) as never;

describe('정보 박스', () => {
  it('교육·교통·단지 정보 줄 형식(이름 + 결과)', () => {
    const b = infoBoxes({
      facts: facts({
        'edu.school.assigned': '서울논현초등학교',
        'edu.school.dist_m': 335,
        'edu.middle.nearest': '서일중학교',
        'edu.middle.dist_m': 938,
        'edu.academy.r500m': 35,
        'edu.academy.r1km': 278,
        'edu.library.nearest': '논현정보도서관',
        'edu.library.dist_m': 888,
        'transit.station.nearest': '신논현',
        'transit.station.dist_m': 420,
        'transit.station.line': '9호선',
        'complex.parking_per_household': 1.3,
      }),
      built: { year: 2018, age: 8 },
      households: 1240,
      commuteMin: 35,
    });
    expect(b.map((x) => x.key)).toEqual(['edu', 'transit', 'info']);
    expect(b[0]!.lines.map((l) => `${l.label} ${l.value}`)).toEqual(['초등학교 논현초 335m', '중학교 서일중 938m', '학원 500m 안 35곳 · 1km 안 278곳', '도서관 논현정보도서관 888m']);
    expect(b[1]!.lines.map((l) => `${l.label} ${l.value}`)).toEqual(['지하철 신논현역 420m (9호선)', '자주 가는 곳까지 약 35분']);
    expect(b[2]!.lines.map((l) => l.value)).toEqual(['2018년에 지었어요 · 8년 됐어요', '1,240세대', '세대당 1.3대']);
    expect(b.map((x) => x.straight)).toEqual([true, true, false]);
    expect(b[0]!.source).toBe('학교 위치 공개 자료 · 2026년 10월 기준');
    expect(b.every((x) => x.lines.length <= INFO_BOX_MAX_LINES)).toBe(true);
  });
  it('값 없는 줄은 확인 불가, 박스 전체가 없으면 숨김, "있을 때만" 줄은 없음', () => {
    const b = infoBoxes({ facts: facts({ 'edu.school.assigned': '서울대곡초등학교', 'edu.school.dist_m': 317 }), built: null, households: null, commuteMin: null });
    expect(b.map((x) => x.key)).toEqual(['edu']);
    expect(b[0]!.lines.map((l) => l.value)).toEqual(['대곡초 317m', null, null, null]);
    expect(infoBoxes({ facts: null, built: null, households: 10, commuteMin: null }).map((x) => x.lines.length)).toEqual([2]);
  });
  it('학교 이름 줄임·기준 달', () => {
    expect(shortSchool('서울대곡초등학교')).toBe('대곡초');
    expect(shortSchool('단국대학교사범대학부속중학교')).toBe('단국대학교사범대학부속중');
    expect(asOfMonth('2026-10-01')).toBe('2026년 10월 기준');
    expect(sourceLine('zoning', null)).toBe('토지이용계획(브이월드) · 조회한 날 기준');
  });
  it('건물 나이 한 곳: "2018년에 지었어요 · 8년 됐어요", 카드 짧은 꼴 "8년 됐어요", "년 차" 없음(D311·D456)', () => {
    expect(builtText(2018, 8)).toBe('2018년에 지었어요 · 8년 됐어요');
    expect(L.builtAgo(8)).toBe('8년 됐어요');
    expect(builtText(2018, 8)).not.toMatch(/년\s*차/);
  });
});

describe('지도에 같이 보기', () => {
  const f = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value, confirmed: true }])) as never;
  it('기본값 표: 조건이 없으면 단지·규제·경계만, 자주 가는 곳 → 역, 첫 집·신혼 → 학교', () => {
    expect(layerDefaults({})).toEqual({ complex: true, reg: true, area: true, subway: false, school: false, bus: false, mart: false, hospital: false, park: false, redev: false, farRed: false, farGray: false, zoning: false, district: false, cadastral: false, schoolZone: false, brokers: false, gosiParcel: false });
    expect(layerDefaults(f({ commute: { hubId: 'gangnam', minutes: 30 } })).subway).toBe(true);
    expect(layerDefaults(f({ must: ['station_near'] })).subway).toBe(true);
    expect(layerDefaults(f({ homes: 'none' })).school).toBe(true);
    expect(layerDefaults(f({ household: { kind: 'couple' } })).school).toBe(true);
    expect(layerDefaults(f({ household: { kind: 'single' } })).school).toBe(false);
    // 저장값이 기본값보다 먼저
    expect(parseLayers('{"subway":false}', layerDefaults(f({ commute: { hubId: 'x', minutes: 1 } }))).subway).toBe(false);
    // DS5-4 D496: 개발 계획(투자 기준이거나 꼭 원한 조건에 정비사업)
    expect(LAYER_DEFAULT_RULES.map((r) => r.id)).toEqual(['subway', 'school', 'reg', 'redev']);
  });
  it('상세 토글 = 지도 레이어 버튼과 같은 상태(같은 저장 칸)', () => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
    render(
      <MemoryRouter initialEntries={['/list?c=fx-1&d=1']}>
        <div data-ui="v2">
          <ListV2View items={FIXTURE_ITEMS} excluded={FIXTURE_EXCLUDED} relax={FIXTURE_RELAX} rows={FIXTURE_ROWS} today={FIXTURE_TODAY} fields={FIXTURE_FIELDS} money={null} data={null} noMap viewport="desktop" />
        </div>
      </MemoryRouter>,
    );
    return screen.findByTestId('v2d-layers').then((box) => {
      const btn = within(box).getByTestId('v2d-layer-school');
      expect(btn.getAttribute('aria-pressed')).toBe('false');
      fireEvent.click(btn);
      expect(JSON.parse(localStorage.getItem(LAYERS_KEY)!)).toMatchObject({ school: true });
      expect(within(screen.getByTestId('v2d-layers')).getByTestId('v2d-layer-school').getAttribute('aria-pressed')).toBe('true');
      cleanup();
      vi.unstubAllGlobals();
    });
  });
});
