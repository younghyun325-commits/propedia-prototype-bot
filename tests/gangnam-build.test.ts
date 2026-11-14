/** P5 build-gangnam: zod 통과, 상식 검사, 12개월·30건·평형대 묶기, 실패 시 기존 파일 보존 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildGangnam,
  monthsBack,
  quantile,
  sanityCheck,
  zodErrors,
  type BuildInput,
  type OutputKey,
} from '../scripts/gangnam/build';
import { writeJsonAtomic } from '../scripts/gangnam/common';
import { OutputValidationError } from '../scripts/lib/atomic';

const SRC = [
  { title: '테스트 출처', url: 'https://www.data.go.kr', fetched_at: '2026-11-14T00:00:00Z' },
];

function input(): BuildInput {
  const sales = Array.from({ length: 35 }, (_, i) => ({
    id: 'kapt:A1',
    contract_date: `2026-${String((i % 10) + 1).padStart(2, '0')}-${String((i % 27) + 1).padStart(2, '0')}`,
    area_m2: 84.9,
    floor: (i % 20) + 1,
    price_man: 200000 + i * 100,
    deal_type: i === 9 ? '직거래' : '중개거래',
  }));
  return {
    now: '2026-11-14T00:00:00Z',
    period36: { from: '2023-12', to: '2026-11' },
    sources: {
      kapt: SRC,
      apt: SRC,
      aptRent: SRC,
      offi: SRC,
      offiRent: SRC,
      presale: SRC,
      geo: SRC,
    },
    kapt: [
      {
        kapt_code: 'A1',
        name: '대치삼성',
        kapt_type: '아파트',
        bjd_code: '1168010600',
        dong_name: '대치동',
        road_address: '서울특별시 강남구 도곡로78길 22',
        jibun_address: '서울특별시 강남구 대치동 1014-3',
        pnu: '1168010600110140003',
        households: 960,
        buildings: 6,
        approved_on: '2000-09-01',
        match_methods: ['pnu_name'],
        apt_seqs: ['11680-205'],
        build_year: 2000,
      },
      {
        kapt_code: 'B1',
        name: '주상복합',
        kapt_type: '주상복합',
        bjd_code: '1168010600',
        dong_name: '대치동',
        road_address: '',
        jibun_address: '',
        pnu: null,
        households: null,
        buildings: null,
        approved_on: null,
        match_methods: [],
        apt_seqs: [],
        build_year: null,
      },
      {
        kapt_code: 'C1',
        name: '거래없는단지',
        kapt_type: '아파트',
        bjd_code: '1168010100',
        dong_name: '역삼동',
        road_address: '',
        jibun_address: '서울특별시 강남구 역삼동 1',
        pnu: null,
        households: 10,
        buildings: 1,
        approved_on: null,
        match_methods: [],
        apt_seqs: [],
        build_year: null,
      },
    ],
    sales: [
      ...sales,
      {
        id: 'kapt:A1',
        contract_date: '2024-05-01',
        area_m2: 59,
        floor: 3,
        price_man: 150000,
        deal_type: '중개거래',
      },
      {
        id: 'aptseq:11680-999',
        contract_date: '2026-05-01',
        area_m2: 59,
        floor: 3,
        price_man: 1,
        deal_type: '중개거래',
      },
    ],
    rents: [
      {
        id: 'kapt:A1',
        contract_date: '2026-03-01',
        area_m2: 84,
        floor: 2,
        deposit_man: 100000,
        monthly_man: 0,
      },
      {
        id: 'kapt:A1',
        contract_date: '2026-04-01',
        area_m2: 84,
        floor: 2,
        deposit_man: 120000,
        monthly_man: 0,
      },
      {
        id: 'kapt:A1',
        contract_date: '2026-05-01',
        area_m2: 84,
        floor: 2,
        deposit_man: 140000,
        monthly_man: 0,
      },
      {
        id: 'kapt:A1',
        contract_date: '2026-05-01',
        area_m2: 84,
        floor: 2,
        deposit_man: 10000,
        monthly_man: 300,
      },
    ],
    officetels: [
      {
        building_id: 'offi:1168010100108320003',
        name: '강남역 쉐르빌',
        name_variants: ['강남역 쉐르빌'],
        bjd_code: '1168010100',
        jibun: '832-3',
        pnu: '1168010100108320003',
        build_year: 2014,
      },
    ],
    offiSales: [
      {
        id: 'offi:1168010100108320003',
        contract_date: '2026-09-04',
        area_m2: 26.08,
        floor: 4,
        price_man: 22500,
        deal_type: '중개거래',
      },
    ],
    offiRents: [
      {
        id: 'offi:1168010100108320003',
        contract_date: '2026-09-09',
        area_m2: 38.96,
        floor: 3,
        deposit_man: 24500,
        monthly_man: 0,
      },
    ],
    presale: [
      {
        id: 'presale:1168010300:디에이치퍼스티어아이파크',
        name: '디에이치 퍼스티어 아이파크',
        linked: false,
        bjd_code: '1168010300',
        dong_name: '개포동',
      },
    ],
    presaleRows: [
      {
        id: 'presale:1168010300:디에이치퍼스티어아이파크',
        contract_date: '2026-09-16',
        area_m2: 112.85,
        floor: 6,
        price_man: 445000,
        trade_kind: 'occupancy_right',
      },
    ],
    geocode: [
      { id: 'kapt:A1', lat: 37.5, lon: 127.06, status: 'ok' },
      { id: 'offi:1168010100108320003', lat: 37.49, lon: 127.03, status: 'ok' },
    ],
    bjdName: new Map([
      ['1168010100', '역삼동'],
      ['1168010600', '대치동'],
      ['1168010300', '개포동'],
    ]),
    cancelled12: { apt: 3, offi: 1, presale: 0 },
    statsExtra: {
      monthly: { 'apt-trade': [{ month: '2026-09', count: 10, cancelled: 1 }] },
      complexes: {
        kapt_total: 3,
        kapt_apartment: 2,
        apt_seq_total: 2,
        apt_seq_matched: 1,
        published: 2,
        trade_weighted_rate: 0.9,
        complex_rate: 0.5,
        by_method: { pnu_name: 1, unmatched: 1 },
        unmatched_top: [],
      },
      officetels: { buildings: 1 },
      presale: { complexes: 1, linked: 0, unlinked: 1, trade_kind_field: true },
      official_prices: {
        status: 'not_collected',
        method: '결정 전',
        units: 0,
        complexes_with_price: 0,
        note: '',
      },
    },
  };
}

describe('build-gangnam', () => {
  it('출력이 zod를 통과하고 상식 검사 위반이 없다', () => {
    const out = buildGangnam(input());
    expect(zodErrors(out as unknown as Record<OutputKey, unknown>)).toEqual([]);
    expect(sanityCheck(out)).toEqual([]);
  });

  it('아파트만 넣고(주상복합 제외), 거래 0건 단지도 넣는다', () => {
    const out = buildGangnam(input());
    expect(out.complexes.complexes.map((c) => c.complex_id)).toEqual(['kapt:A1', 'kapt:C1']);
    const a = out.complexes.complexes[0]!;
    expect(a.trade_count_36m).toBe(36);
    expect(a.area_bands).toEqual(['20', '30']);
    expect(out.complexes.complexes[1]!.trade_count_36m).toBe(0);
    expect(out.complexes.basis).toBe('exclusive_area');
  });

  it('매매: 최근 12개월, 최대 30건, 최신순, 직거래 표시 유지, 동 정보 없음', () => {
    const out = buildGangnam(input());
    expect(out.trades.period).toEqual({ from: '2025-12', to: '2026-11' });
    const g = out.trades.groups.find((x) => x.id === 'kapt:A1' && x.band === '30')!;
    expect(g.count_12m).toBe(35);
    expect(g.trades).toHaveLength(30);
    const dates = g.trades.map((t) => t.contract_date);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(out.trades.groups.some((x) => x.band === '20')).toBe(false); // 2024년 거래는 12개월 밖
    expect(JSON.stringify(out.trades)).not.toMatch(/"dong"|aptDong/);
    expect(out.trades.groups.flatMap((x) => x.trades).some((t) => t.deal_type === '직거래')).toBe(
      true,
    );
    // 미매칭 단지(aptseq:)의 거래는 넣지 않는다
    expect(out.trades.groups.some((x) => x.id.startsWith('aptseq:'))).toBe(false);
  });

  it('전월세 요약: 전세 중앙값·25%·75%, 월세 보증금·월세 중앙값', () => {
    const out = buildGangnam(input());
    const g = out.rents.groups[0]!;
    expect(g.jeonse).toEqual({
      count: 3,
      deposit_median: 120000,
      deposit_p25: 110000,
      deposit_p75: 130000,
    });
    expect(g.monthly).toEqual({ count: 1, deposit_median: 10000, rent_median: 300 });
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
  });

  it('상식 검사: 일부러 넣은 위반 1건만 잡는다', () => {
    const out = buildGangnam(input());
    const t = out.trades.groups[0]!.trades[0]!;
    t.contract_date = '2023-01-15'; // 기간 밖
    const v = sanityCheck(out);
    expect(v).toHaveLength(1);
    expect(v[0]).toMatch(/기간 밖/);
  });

  it('상식 범위 밖 거래(층 99)는 결과에서 빼고 경고로 남긴다', () => {
    const inp = input();
    inp.sales.push({
      id: 'kapt:A1',
      contract_date: '2026-10-01',
      area_m2: 84,
      floor: 99,
      price_man: 1,
      deal_type: '중개거래',
    });
    const out = buildGangnam(inp);
    expect(out.warnings.some((w) => /층 99/.test(w))).toBe(true);
    expect(sanityCheck(out)).toEqual([]);
  });

  it('좌표가 강남구 박스 밖이면 상식 검사와 의심 목록에 잡힌다', () => {
    const inp = input();
    inp.geocode[0] = { id: 'kapt:A1', lat: 37.6, lon: 126.9, status: 'ok' };
    const out = buildGangnam(inp);
    expect(sanityCheck(out)).toHaveLength(1);
    expect(out.stats.geocode.suspects.find((s) => s.id === 'kapt:A1')?.reason).toBe(
      '강남구 경계 박스 밖',
    );
  });

  it('분양권: trade_kind 유지, linked 표시', () => {
    const out = buildGangnam(input());
    expect(out.presale.complexes[0]).toMatchObject({ linked: false, trade_count_36m: 1 });
    expect(out.presale.groups[0]!.trades[0]!.trade_kind).toBe('occupancy_right');
  });

  it('monthsBack', () => {
    expect(monthsBack('2026-11', 12)).toBe('2025-12');
    expect(monthsBack('2026-01', 2)).toBe('2025-12');
  });
});

describe('실패 시 기존 파일 보존', () => {
  it('검증이 실패하면 기존 파일을 바꾸지 않고 임시 파일도 남기지 않는다', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gangnam-'));
    const file = path.join(dir, 'complexes.json');
    fs.writeFileSync(file, '{"old":true}\n');
    expect(() => writeJsonAtomic([{ file, data: { new: true } }], () => ['일부러 실패'])).toThrow(
      OutputValidationError,
    );
    expect(fs.readFileSync(file, 'utf8')).toBe('{"old":true}\n');
    expect(fs.readdirSync(dir)).toEqual(['complexes.json']);
    writeJsonAtomic([{ file, data: { new: true } }]);
    expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toEqual({ new: true });
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
