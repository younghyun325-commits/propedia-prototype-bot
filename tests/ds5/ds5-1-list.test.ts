/**
 * DS5-1 A~E 순수 규칙: 가격 표기(억·천만 단위·범위·거래 없음·평수 우선) · formatMatch(n/m·막대 색 경계) · 정렬 4종 · 맞는/덜 맞는 구역 ·
 * 동별 묶음·동 순서 · 검색(이름·별칭, 안 맞는 단지 포함) · 지도 핀 나눔(맞는 단지는 묶지 않음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIXTURE_ITEMS, FIXTURE_ROWS } from '../../src/app/v2/list/listFixture';
import {
  GOOD_DOT_MAX_ZOOM,
  CLUSTER_MAX_ZOOM,
  formatMatch,
  groupByDong,
  isGood,
  matchOf,
  pinFeatures,
  searchRows,
  sortItems,
  sortKeyOf,
  splitGood,
  splitPins,
} from '../../src/app/v2/list/listV2Model';
import { pinPriceOf, priceView, recentTrade, wonFull, wonPin, wonShort } from '../../src/app/v2/list/priceView';
import type { ListupItem } from '../../src/engine/listup/types';
import type { MasterRow } from '../../src/data/complexMaster';

const apt = FIXTURE_ITEMS.filter((x) => x.type === 'apt');

describe('A 가격 표기 한 곳', () => {
  it('억·만 전체 표기 · 천만 단위 짧은 표기 · 핀', () => {
    expect(wonFull(123000)).toBe('12억 3,000만 원');
    expect(wonFull(120000)).toBe('12억 원');
    expect(wonFull(9500)).toBe('9,500만 원');
    expect(wonShort(118000)).toBe('11억 8천');
    expect(wonShort(125400)).toBe('12억 5천');
    expect(wonShort(120000)).toBe('12억');
    expect(wonShort(8000)).toBe('8천만');
    expect(wonPin(123000)).toBe('12.3억');
    expect(wonPin(9500)).toBe('9,500만');
    expect(wonFull(0)).toBe('');
  });
  it('최근 1년 여러 건이면 범위 + "최근 1년 n건", 한 건이면 값 + 면적·거래 달, 없으면 null', () => {
    const r1 = priceView(FIXTURE_ROWS.get('fx-1'), ['30']);
    expect(r1).toMatchObject({ main: '16억 5천 ~ 17억 8천', meta: '최근 1년 5건' });
    const r2 = priceView(FIXTURE_ROWS.get('fx-2'), ['30']);
    expect(r2).toMatchObject({ main: '16억 5,000만 원', meta: '85㎡ · 2026년 9월 거래' });
    const r4 = priceView(FIXTURE_ROWS.get('fx-4'), ['30']);
    expect(r4.main).toBeNull();
    expect(pinPriceOf(FIXTURE_ROWS.get('fx-4'), ['30'])).toBeNull();
    // 범위 두 끝이 천만 단위로 같으면 한 건처럼(fx-3: 14억 8천 ~ 15억 → 다름, 범위 그대로)
    expect(priceView(FIXTURE_ROWS.get('fx-3'), ['30']).main).toBe('14억 8천 ~ 15억');
  });
  it('고른 평수 거래 우선, 없으면 가장 최근 거래', () => {
    const row = { summary: { trade_recent: { '20': { d: '2026-10-01', p: 100000, m2: 59, n: 1 }, '30': { d: '2026-08-01', p: 150000, m2: 84, n: 1 } } } } as unknown as MasterRow;
    expect(recentTrade(row, ['30'])?.band).toBe('30');
    expect(recentTrade(row, ['40'])?.band).toBe('20');
    expect(recentTrade(row)?.band).toBe('20');
  });
  it('추정 시세는 이미 있는 값(summary.est p50)만', () => {
    const row = { summary: { est: { '30': { p50: 171000, low: 160000, high: 180000 } } } } as unknown as MasterRow;
    expect(priceView(row, ['30'])).toMatchObject({ main: null, estimate: '추정 시세 약 17.1억' });
    expect(priceView(FIXTURE_ROWS.get('fx-1'), ['30']).estimate).toBeNull();
  });
});

describe('B 몇 개 중 몇 개', () => {
  it('formatMatch: 글·배지·칸·색 경계(전부 파랑 · 절반 이상 초록 · 그 아래 회색)', () => {
    expect(formatMatch(4, 7)).toMatchObject({ text: '7개 중 4개 맞아요', badge: '4/7', tone: 'half' });
    expect(formatMatch(4, 7).cells).toEqual([true, true, true, true, false, false, false]);
    expect(formatMatch(7, 7).tone).toBe('all');
    expect(formatMatch(3, 7).tone).toBe('low');
    expect(formatMatch(1, 2).tone).toBe('half');
    expect(formatMatch(0, 0)).toMatchObject({ badge: null, tone: 'low' });
  });
  it('정렬 4종(맞은 개수순 = 맞은 수 → 가격 있음 → 이름 · 가격 낮은/높은 순 = 없는 단지는 맨 뒤 · 이름순)', () => {
    const p = (it: ListupItem): number | null => FIXTURE_ROWS.get(it.cx_id)!.summary.trade_recent?.['30']?.p ?? null;
    const ids = (k: Parameters<typeof sortItems>[1]) => sortItems(apt, k, p).map((x) => x.cx_id);
    // DS10 S2: 맞은 수 같으면 가격 낮은 순(가격 모름은 뒤) — fx-1·2·3(2개) → 가격 낮은 fx-3·fx-2·fx-1, fx-4·fx-5(1개) → 가격 있는 fx-5 먼저
    expect(ids('match')).toEqual(['fx-3', 'fx-2', 'fx-1', 'fx-5', 'fx-4']);
    expect(ids('price_asc')).toEqual(['fx-5', 'fx-3', 'fx-2', 'fx-1', 'fx-4']);
    expect(ids('price_desc')).toEqual(['fx-1', 'fx-2', 'fx-3', 'fx-5', 'fx-4']);
    expect(ids('name')).toEqual(['fx-1', 'fx-2', 'fx-3', 'fx-4', 'fx-5']);
    expect(sortKeyOf('price_asc')).toBe('price_asc');
    expect(sortKeyOf('rank')).toBe('match');
    expect(sortKeyOf(null)).toBe('match');
  });
});

describe('C 맞는 단지 / 덜 맞는 단지', () => {
  it('맞는 조건 ≥ 판정한 조건의 절반', () => {
    expect(apt.map((x) => `${x.cx_id}:${matchOf(x).badge}:${isGood(x) ? 'good' : 'less'}`)).toEqual(['fx-1:2/2:good', 'fx-2:2/2:good', 'fx-3:2/4:good', 'fx-4:1/2:good', 'fx-5:1/3:less']);
    const { good, less } = splitGood(apt);
    expect(good.map((x) => x.cx_id)).toEqual(['fx-1', 'fx-2', 'fx-3', 'fx-4']);
    expect(less.map((x) => x.cx_id)).toEqual(['fx-5']);
  });
});

describe('D 동별 · 검색', () => {
  const mk = (n: number, bjd: string, dong: string, met: number, total: number): ListupItem =>
    ({ ...apt[0]!, cx_id: `d${n}`, url_id: `d${n}`, name: `단지${n}`, bjd, dong_name: dong, metCount: met, unmetCount: total - met, unknownCount: 0 }) as ListupItem;
  it('동 순서: 맞는 단지가 많은 동부터 → 전체 많은 순 → 이름, 동 안 순서는 그대로', () => {
    const g = groupByDong([mk(1, 'A', '대치동', 1, 3), mk(2, 'B', '논현동', 3, 3), mk(3, 'B', '논현동', 0, 3), mk(4, 'A', '대치동', 1, 3), mk(5, 'C', '역삼동', 2, 3)]);
    expect(g.map((x) => `${x.dong}:${x.good}/${x.items.length}`)).toEqual(['논현동:1/2', '역삼동:1/1', '대치동:0/2']);
    expect(g[0]!.items.map((x) => x.cx_id)).toEqual(['d2', 'd3']);
  });
  it('이름·별칭 포함(공백 무시), 조건 밖 단지도, 최대 8개, 앞에서 맞는 이름 먼저', () => {
    const rows = [...FIXTURE_ROWS.values(), { ...FIXTURE_ROWS.get('fx-1')!, cx_id: 'fx-x1', name: '래미안 대치팰리스', aliases: ['래대팰'] }];
    expect(searchRows('가상', rows).map((r) => r.cx_id)).toHaveLength(6);
    expect(searchRows('대치 팰리스', rows).map((r) => r.cx_id)).toEqual(['fx-x1']);
    expect(searchRows('래대팰', rows).map((r) => r.cx_id)).toEqual(['fx-x1']);
    expect(searchRows('  ', rows)).toEqual([]);
    const many = Array.from({ length: 12 }, (_, i) => ({ ...FIXTURE_ROWS.get('fx-1')!, cx_id: `m${i}`, name: `강남단지${i}` }));
    expect(searchRows('강남', many)).toHaveLength(8);
  });
  it('검색어는 주소·기록에 남기지 않는다(검색 칸 상태만)', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../src/app/v2/list/ListV2.tsx'), 'utf8');
    const box = src.slice(src.indexOf('function SearchBox'), src.indexOf('function NoAllNotice'));
    expect(box).not.toMatch(/setSp|setSearchParams|localStorage|sessionStorage|console\.|testEvent|fetch\(/);
  });
});

describe('E 멀리 봐도 맞는 단지는 보이게', () => {
  it('맞는 단지는 묶지 않는 소스, 덜 맞는 단지만 묶음 · 점은 줌 13 미만', () => {
    const fc = pinFeatures([...apt, { ...apt[4]!, cx_id: 'fx-1b' }], new Map([...FIXTURE_ROWS, ['fx-1b', FIXTURE_ROWS.get('fx-1')!]]));
    const s = splitPins(fc);
    expect(s.good.features.map((f) => f.properties.cx)).toEqual(['fx-1', 'fx-2', 'fx-3', 'fx-4']);
    expect(s.less.features.map((f) => f.properties.cx)).toEqual(['fx-1b']);
    expect(GOOD_DOT_MAX_ZOOM).toBe(13);
    expect(CLUSTER_MAX_ZOOM).toBeLessThan(GOOD_DOT_MAX_ZOOM);
    const map = fs.readFileSync(path.resolve(__dirname, '../../src/app/v2/list/ListMap.tsx'), 'utf8');
    // DS9 R1이 지도를 바꿈(D527): 묶음(cluster) 없이 모든 단지 한 소스(cx), 멀리는 초록·파랑 점, 경계는 한 소스(area)에 레이어 넷(회색 점선 한 겹 더).
    // splitPins·GOOD_DOT_MAX_ZOOM은 목록 쪽 규칙으로 남아 있어 위에서 그대로 본다. 새 지도 규칙은 tests/ds9/fit-map.test.ts.
    expect(map).not.toMatch(/cluster: true/);
    expect(map).toMatch(/addSource\('cx', \{ type: 'geojson'/);
    expect(map.match(/source: 'area'/g)).toHaveLength(4);
    // 역 반경 원은 다시 그리지 않음(D445) — 역은 점 레이어만(D458)
    expect(map).not.toMatch(/st-ring|circlePolygon/);
  });
});
