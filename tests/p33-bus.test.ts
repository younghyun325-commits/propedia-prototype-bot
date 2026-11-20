/**
 * P33 F 버스 노선 선(src/features/map/infra/routeLine.ts): 순번 정렬, 회차 지점, 표본 노선 5개가 끊김 없이 이어짐, 강남구 밖 구간 끊기.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BUS_ROUTE_STYLE,
  ROUTE_ARROW_IMAGE,
  ROUTE_BASIS,
  ROUTE_GAP_M,
  arrowImage,
  routeGeometry,
  routeLineLayers,
  routeStops,
  sortBySeq,
  turnIndex,
} from '../src/features/map/infra/routeLine';
import { INFRA_GROUP_COLOR } from '../src/config/infraColors';
import { MAP_FLAGS } from '../src/features/map/flags';

const rd = (p: string) => JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8'));
const routes = rd('public/data/map/layers/bus_routes.json').routes as { route_id: string; route_no: string; gangnam_stop_ids: string[] }[];
const stops = rd('public/data/map/layers/bus_stops.geojson').features as { properties: { ars_no: string }; geometry: { coordinates: number[] } }[];
const byArs = new Map(stops.map((f) => [f.properties.ars_no, f.geometry.coordinates]));
const at = (a: string) => {
  const c = byArs.get(a);
  return c ? { lon: c[0]!, lat: c[1]! } : null;
};

describe('P33 F-4 순번 정렬', () => {
  it('뒤섞인 입력 → 순번대로, 같은 순번은 들어온 순서', () => {
    const mixed = [
      { seq: 3, ars: 'c' },
      { seq: 1, ars: 'a' },
      { seq: 2, ars: 'b1' },
      { seq: 2, ars: 'b2' },
    ];
    expect(sortBySeq(mixed).map((x) => x.ars)).toEqual(['a', 'b1', 'b2', 'c']);
    expect(mixed[0]!.ars).toBe('c'); // 원본은 그대로
  });
  it('원자료 배열 순서가 순번(seq 필드 없음)', () => {
    expect(routeStops(['22015', '22013', '22011'])).toEqual([
      { seq: 1, ars: '22015' },
      { seq: 2, ars: '22013' },
      { seq: 3, ars: '22011' },
    ]);
  });
});

describe('P33 F-2 회차 지점', () => {
  const line = (n: number) => Array.from({ length: n }, (_, i) => ({ lon: 127 + i * 0.003, lat: 37.5 }));
  it('갔다가 돌아오면 가장 먼 정류장', () => {
    const out = line(5);
    const back = [...out].reverse().slice(1).map((p) => ({ ...p, lat: p.lat + 0.0003 }));
    expect(turnIndex([...out, ...back])).toBe(4);
  });
  it('한 방향만 지나면 회차 없음, 3곳 미만도 없음', () => {
    expect(turnIndex(line(6))).toBeNull();
    expect(turnIndex(line(2))).toBeNull();
  });
});

describe('P33 F-2 선 만들기', () => {
  it('강남구 밖을 돌아온 구간(이웃 정류장이 1.5km 넘게 떨어짐)은 잇지 않는다', () => {
    const pts: Record<string, { lon: number; lat: number }> = {
      a: { lon: 127.0, lat: 37.5 },
      b: { lon: 127.003, lat: 37.5 },
      c: { lon: 127.05, lat: 37.5 }, // b에서 약 4km
      d: { lon: 127.053, lat: 37.5 },
    };
    const g = routeGeometry('r', ['a', 'b', 'c', 'd', 'x'], (k) => pts[k] ?? null);
    expect(ROUTE_GAP_M).toBe(1500);
    expect(g.gaps).toBe(1);
    expect(g.lines.features).toHaveLength(2);
    expect(g.missing).toEqual(['x']);
  });
  it('표본 노선 5개(146·340·472·3412·N13): 정류장 좌표가 모두 있고 한 줄로 끊김 없이 이어지며 회차 지점이 하나', () => {
    for (const no of ['146', '340', '472', '3412', 'N13']) {
      const r = routes.find((x) => x.route_no === no);
      expect(r, no).toBeTruthy();
      const g = routeGeometry(r!.route_id, r!.gangnam_stop_ids, at);
      expect(g.missing, no).toEqual([]);
      expect(g.gaps, no).toBe(0);
      expect(g.lines.features, no).toHaveLength(1);
      expect(g.lines.features[0]!.geometry.coordinates, no).toHaveLength(r!.gangnam_stop_ids.length);
      expect(g.turn.features, no).toHaveLength(1);
    }
  });
  it('노선 자료의 정류장 번호는 모두 정류장 자료에 있다', () => {
    const miss = routes.flatMap((r) => r.gangnam_stop_ids.filter((a) => !byArs.has(a)));
    expect(miss).toEqual([]);
  });
});

describe('P33 F-2 지도 레이어·범례', () => {
  it('노선 색 4px + 흰 외곽, 방향 화살표(선 따라 반복), 회차 원 — 정류장 칩보다 아래', () => {
    const ls = routeLineLayers() as { id: string; type: string; paint?: Record<string, unknown>; layout?: Record<string, unknown> }[];
    expect(ls.map((l) => l.id)).toEqual(['route-line-casing', 'route-line', 'route-arrow', 'route-turn']);
    expect(ls[1]!.paint).toMatchObject({ 'line-color': BUS_ROUTE_STYLE.color, 'line-width': 4 });
    expect(ls[0]!.paint).toMatchObject({ 'line-color': '#ffffff', 'line-width': 4 + 2 * BUS_ROUTE_STYLE.casingWidth });
    expect(ls[2]!.layout).toMatchObject({ 'symbol-placement': 'line', 'icon-image': ROUTE_ARROW_IMAGE });
    expect(BUS_ROUTE_STYLE.color).toBe(INFRA_GROUP_COLOR.bus.fill);
    const img = arrowImage();
    expect(img.data.some((v, i) => i % 4 === 3 && v === 255)).toBe(true);
  });
  it('직선 연결이라 범례에 "실제 도로와 다를 수 있어요", 노선 고르기 켬', () => {
    expect(ROUTE_BASIS.current).toBe('straight');
    expect(ROUTE_BASIS.straightNote).toContain('실제 도로와 다를 수 있어요');
    expect(MAP_FLAGS.busRoute).toBe(true);
  });
});
