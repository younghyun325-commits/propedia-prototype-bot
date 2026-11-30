/**
 * A03-2 H 단지 사실 묶음: 목록 밖 id 0·단지 안 중복 0 · 모든 사실에 source·as_of·status · 값 없음 = null + unknown · 규칙 사실은 모두 unverified ·
 * 금액 사실은 MCP 출력에 없음 · 같은 숫자는 같은 값(마스터 요약 = 사실 파일 = /pro가 읽는 원자료, 단지 50곳) · 통근·공시가격은 픽스처로만 · 대표자명 0.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ComplexFactsFile } from '../../src/engine/facts/types';
import type { ComplexMasterFile } from '../../src/data/complexMaster';
import { factOf } from '../../src/engine/facts/build';
import { factProblems, isMoneyFact, patternOf, readFactIdDefs } from '../../scripts/complexes/factIds';
import { commuteFileOf, routeQueries } from '../../scripts/commute/build-matrix';
import { aggregatePubPrice, rowsOf } from '../../scripts/complexes/fetch-pubprice';
import { hubCoords, parseStationCsv, pickStation } from '../../scripts/commute/hub-coords';
import { getComplex } from '../../src/mcp/tools';
import type { McpData } from '../../src/mcp/data';
import { readLocalData } from '../../scripts/mcp/appCount';

const ROOT = path.resolve(__dirname, '..', '..');
const DIR = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-facts');
const read = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as T;
const files: ComplexFactsFile[] = fs
  .readdirSync(DIR)
  .sort()
  .map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as ComplexFactsFile);
const defs = readFactIdDefs(ROOT);
const master = read<ComplexMasterFile>('public/data/gangnam/complex-master.json');

describe('A03 사실 id·형식', () => {
  it('단지마다 파일 하나(마스터 단지 수와 같음), 파일 이름 = url_id', () => {
    expect(files.length).toBe(master.complexes.filter((r) => !r.retired).length);
    for (const f of files) expect(fs.existsSync(path.join(DIR, `${f.url_id}.json`))).toBe(true);
  });
  it('fact-ids.yaml에 없는 id 0 · 단지 안 중복 0 · source·as_of·status 있음 · 값 없음은 null + unknown', () => {
    const problems = files.flatMap((f) => factProblems(f, defs));
    expect(problems).toEqual([]);
    for (const f of files)
      for (const x of f.facts) {
        expect(x.source.length).toBeGreaterThan(0);
        expect(Object.prototype.hasOwnProperty.call(x, 'as_of')).toBe(true);
        expect(x.value).not.toBe('');
        if (x.value === null) expect(x.status === 'unknown' || (x.id.startsWith('rule.') && x.status === 'unverified')).toBe(true);
      }
  });
  it('목록 밖 id는 잡는다(검사 자체)', () => {
    const bad: ComplexFactsFile = { cx_id: 'x', url_id: 'x', built_at: '2026-11-30', data_as_of: {}, facts: [{ id: 'price.score', value: 1, unit: '', source: 's', as_of: '2026', status: 'ok' }] };
    expect(factProblems(bad, defs)[0]).toContain('목록에 없는 사실 id');
    expect(patternOf('price.est.{band}.p50').test('price.est.40p.p50')).toBe(true);
    expect(patternOf('price.est.{band}.p50').test('price.est.84.p50')).toBe(false);
  });
  it('규칙 사실은 모두 unverified(H-01 전 — rules.json verified true 0개)', () => {
    let n = 0;
    for (const f of files)
      for (const x of f.facts)
        if (x.id.startsWith('rule.')) {
          expect(x.status).toBe('unverified');
          n++;
        }
    expect(n).toBeGreaterThan(0);
  });
  it('관리비·통근·공시가격은 자료가 없어 모두 unknown(확인 불가 ?) — 0이나 짐작값 없음', () => {
    for (const f of files)
      for (const x of f.facts) if (x.id === 'fee.per_m2' || x.id.startsWith('transit.commute.') || x.id.startsWith('pub_price.')) expect([x.value, x.status]).toEqual([null, 'unknown']);
  });
  it('대표자명 칸 0(D7)', () => {
    for (const f of files) expect(JSON.stringify(f)).not.toMatch(/rep_name|대표자/);
  });
  it('금액 여부: 추정·실거래·전월세·공시가격·관리비·공시지가 값은 money', () => {
    for (const id of ['price.est.30.p50', 'trade.20.recent.1', 'rent.30.jeonse_median', 'pub_price.O2', 'fee.per_m2', 'land_price.latest']) expect(isMoneyFact(id, defs)).toBe(true);
    for (const id of ['complex.households', 'edu.academy.r1km', 'transit.station.dist_m', 'gosi.coverage']) expect(isMoneyFact(id, defs)).toBe(false);
  });
});

describe('A03 금액 사실은 MCP 출력에 없다', () => {
  let data: McpData;
  beforeAll(async () => {
    data = (await readLocalData(ROOT, '2026-11-30')) as McpData;
  });
  it('은마·오피스텔: 사실 파일의 금액 값(추정·실거래 가격)이 get_complex 글에 나오지 않음', () => {
    for (const id of ['kapt:A13583507', 'OF-1168010100-c672ba7f']) {
      const f = files.find((x) => x.cx_id === id)!;
      const out = JSON.stringify(getComplex(id, data, { 'listing.use': { value: 'live', basis: 'said' } } as never));
      const money = f.facts.filter((x) => isMoneyFact(x.id, defs) && x.value !== null);
      expect(money.length).toBeGreaterThan(0);
      for (const x of money) {
        const nums = JSON.stringify(x.value).match(/\d{5,}/g) ?? [];
        for (const n of nums) expect(out.includes(n), `${id} ${x.id} ${n}`).toBe(false);
      }
    }
  });
});

describe('A03 같은 숫자는 같은 값(단지 50곳 표본)', () => {
  const est = read<{ rows: { complex_id: string; area_band: string; low_man: number | null; mid_man: number | null; high_man: number | null }[] }>('public/data/gangnam/estimates.json').rows;
  const oest = read<{ rows: { complex_id: string; area_band: string; low_man: number | null; mid_man: number | null; high_man: number | null }[] }>('public/data/gangnam/officetel-estimates.json').rows;
  const apts = read<{ complexes: { complex_id: string; households: number | null }[] }>('public/data/gangnam/complexes.json').complexes;
  const bld = read<{ complexes: { complexId: string; approvedDate: string | null }[] }>('public/data/gangnam/complex-buildings.json').complexes;
  const live = master.complexes.filter((r) => !r.retired);
  const sample = live.filter((_, i) => i % Math.floor(live.length / 50) === 0).slice(0, 50);
  it('표본 50곳(추정 범위가 있는 단지 포함)', () => {
    expect(sample.length).toBe(50);
    expect(sample.filter((r) => r.summary.est).length).toBeGreaterThan(10);
  });
  it('추정 범위·세대수·준공: 마스터 요약 = 사실 파일 = 원자료(/pro가 읽는 estimates·complexes·complex-buildings)', () => {
    for (const r of sample) {
      const f = files.find((x) => x.cx_id === r.cx_id)!;
      const rows = (r.type === 'apt' ? est : oest).filter((x) => x.complex_id === r.cx_id);
      for (const row of rows) {
        const k = row.area_band.replace('+', 'p');
        expect(factOf(f, `price.est.${k}.p50`)?.value ?? null).toBe(row.mid_man);
        expect(r.summary.est?.[k]?.p50 ?? null).toBe(row.mid_man);
        expect(r.summary.est?.[k]?.low ?? null).toBe(row.mid_man === null ? null : row.low_man);
        expect(r.summary.est?.[k]?.high ?? null).toBe(row.mid_man === null ? null : row.high_man);
      }
      const hh = apts.find((a) => a.complex_id === r.cx_id)?.households ?? null;
      expect(r.households).toBe(hh);
      expect(factOf(f, 'complex.households')?.value).toBe(hh);
      const ad = bld.find((b) => b.complexId === r.cx_id)?.approvedDate ?? null;
      expect(r.approved_ym).toBe(ad ? ad.slice(0, 7) : null);
      expect(factOf(f, 'complex.approved_ym')?.value).toBe(ad ? ad.slice(0, 7) : null);
    }
  });
});

describe('A03 F 통근(픽스처 — 경로 API 호출 없음)', () => {
  it('저장된 결과가 없으면 모든 칸 unknown(줄 없음), 있으면 그 값만(직선거리로 짐작하지 않음)', () => {
    const hubs = [{ id: 'gangnam', name: '강남역' }];
    expect(commuteFileOf(hubs, []).complexes).toEqual({});
    const f = commuteFileOf(hubs, [{ source: '시험', as_of: '2026-12-01', minutes: { gangnam: { 'kapt:A1': 23.4, 'kapt:A2': null } } }]);
    expect(f.complexes).toEqual({ 'kapt:A1': { gangnam: 23 } });
    expect(f.method).toBe('route_api_saved');
  });
  it('질문 목록은 좌표 있는 단지·목적지만', () => {
    const q = routeQueries(master, [{ id: 'gangnam', lat: 37.49, lon: 127.02 }, { id: 'x', lat: null, lon: null }], '2026-12-01T08:00:00+09:00');
    expect(q.length).toBe(master.complexes.filter((r) => r.center && !r.retired).length);
  });
  it('저장소 commute.json: 목적지 20곳·값 0(H-66 전)', () => {
    const c = read<{ hubs: unknown[]; complexes: Record<string, unknown>; method: string }>('public/data/gangnam/commute.json');
    expect(c.hubs.length).toBe(20);
    expect(c.complexes).toEqual({});
    expect(c.method).toBe('none');
  });
  it('목적지 역 좌표: 같은 이름 여러 노선이면 역사_ID가 가장 작은 행, 괄호 앞부분 일치, 없으면 null', () => {
    const csv = '"역사_ID","역사명","호선","위도","경도"\n"4509","시청.용인대","에버라인선","37.2","127.1"\n"0201","시청","2호선","37.5635","126.9754"\n"0151","시청","1호선","37.5657","126.9770"\n"0216","잠실(송파구청)","2호선","37.5132","127.1001"\n';
    const rows = parseStationCsv(csv);
    expect(pickStation(rows, '시청')?.id).toBe('0151');
    expect(pickStation(rows, '잠실')?.id).toBe('0216');
    expect(pickStation(rows, '판교')).toBeNull();
    const h = hubCoords(rows, [{ id: 'cityhall', name: '시청', station: '시청' }], null);
    expect(h.hubs[0]).toMatchObject({ lat: 37.5657, lon: 126.977, rows: 2 });
  });
  it('저장소 commute-hub-coords.json: 20곳 모두 좌표(서울시 역사마스터 OA-21232)', () => {
    const c = read<{ source: { dataset_id: string }; hubs: { lat: number | null }[] }>('data-src/derived/commute-hub-coords.json');
    expect(c.source.dataset_id).toBe('OA-21232');
    expect(c.hubs.filter((h) => h.lat === null)).toEqual([]);
  });
});

describe('A03 G 공시가격(픽스처 — 브이월드 호출 없음)', () => {
  it('호 단위 행 → 평형대별 중앙값·호 수(숫자가 아닌 행은 뺌)', () => {
    const json = {
      apartHousingPrices: {
        field: [
          { pnu: 'p', stdrYear: '2026', prvuseAr: '76.79', pblntfPc: '2358000000' },
          { pnu: 'p', stdrYear: '2026', prvuseAr: '76.79', pblntfPc: '2302000000' },
          { pnu: 'p', stdrYear: '2026', prvuseAr: '84.43', pblntfPc: '2500000000' },
          { pnu: 'p', stdrYear: '2026', prvuseAr: 'x', pblntfPc: '1' },
        ],
      },
    };
    expect(aggregatePubPrice(rowsOf(json), 'apt')).toEqual({ '20': { median_won: 2330000000, units: 2 }, '30': { median_won: 2500000000, units: 1 } });
    expect(() => rowsOf({})).toThrow();
  });
  it('H-67이 confirmed가 아니면 fetch:pubprice는 호출하지 않는다(관문 open)', () => {
    const gates = fs.readFileSync(path.join(ROOT, 'data-src', 'release-gates.yaml'), 'utf8');
    expect(gates).toMatch(/- id: H-67[\s\S]*?status: open/);
    expect(fs.existsSync(path.join(ROOT, 'data-src', 'derived', 'pubprice.json'))).toBe(false);
  });
});
