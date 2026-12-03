/**
 * P5.2: GIS건물통합정보 좌표(build-coords), 공시가격 파일 적재(load:official), 브랜드 표기·rtms_only·주상복합,
 * 골드셋(내보내기·정확도), 원칙(브이월드 좌표 없음).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import iconv from 'iconv-lite';
import YAML from 'yaml';
import { describe, expect, it } from 'vitest';
import {
  combineCentroids,
  dbfAscii,
  epsgOfPrj,
  makeToWgs84,
  mergePnuCentroids,
  outsideGangnam,
  pnuConsistent,
  polygonCentroid,
  readDbfHeader,
  readShpPolygon,
  readShxOffsets,
  type PnuCentroid,
  type Ring,
} from '../scripts/gangnam/coords';
import {
  areaBucket,
  floorFromHo,
  makeLinker,
  parseRow,
  resolveColumns,
  splitLine,
  summarizeByBand,
  summarizeByBucket,
  wonToMan,
  type OfficialLayout,
  type OfficialUnit,
} from '../scripts/gangnam/official';
import { readLayout, streamOfficialFile, wantedFile } from '../scripts/fetch-official-prices';
import { normalizeName } from '../scripts/gangnam/names';
import { readBrandMap, readNameRules } from '../scripts/gangnam/common';
import { rtmsOnlyComplex } from '../scripts/match-complexes';
import { INCLUDED_KAPT_TYPES } from '../scripts/gangnam/build';
import { isLegacyGoldset, updateGoldset } from '../scripts/gangnam/goldset';
import { reportMarkdown } from '../scripts/eval-matching';
import {
  GoldsetFileSchema,
  applyReviews,
  goldsetAccuracy,
  goldsetToYaml,
  type GoldsetItem,
} from '../src/data/goldset';

const ROOT = path.resolve(__dirname, '..');
const FIX = path.join(__dirname, 'fixtures');
const PRJ = fs.readFileSync(path.join(FIX, 'gis', 'AL_D010_11_sample.prj'), 'utf8');

// 위도 1도 ≈ 111km, 경도 1도 ≈ 111km × cos(위도)
const meters = (a: [number, number], b: [number, number]) => {
  const dLat = (a[1] - b[1]) * 111_320;
  const dLon = (a[0] - b[0]) * 111_320 * Math.cos((a[1] * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
};

describe('build-coords: 좌표 변환', () => {
  it('.prj는 EPSG:5186(중부원점 2010)', () => {
    expect(epsgOfPrj(PRJ)).toBe('5186');
  });

  it('.prj 기준 원점(200000, 600000)은 정의상 경도 127°·위도 38° — 1m 이내', () => {
    const f = makeToWgs84(PRJ);
    expect(meters(f(200000, 600000), [127, 38])).toBeLessThan(1);
  });

  it('강남구 안의 점은 강남구 박스 안으로 바뀐다', () => {
    const [lon, lat] = makeToWgs84(PRJ)(202283.61, 545019.09); // 역삼동 601-1 건물 중심
    expect(outsideGangnam(lat, lon)).toBe(false);
    expect(lat).toBeCloseTo(37.5046, 3);
    expect(lon).toBeCloseTo(127.0258, 3);
  });
});

describe('build-coords: 면적 가중 중심점', () => {
  const square = (x: number, y: number, s: number): Ring => [
    [x, y],
    [x, y + s],
    [x + s, y + s],
    [x + s, y],
  ]; // 시계 방향(SHP 바깥 고리)

  it('정사각형 하나: 면적과 가운데', () => {
    const c = polygonCentroid([square(200000, 545000, 10)])!;
    expect(c.area).toBeCloseTo(100);
    expect(c.cx).toBeCloseTo(200005);
    expect(c.cy).toBeCloseTo(545005);
  });

  it('구멍(반시계 고리)은 면적에서 빠진다', () => {
    const hole: Ring = [
      [200002, 545002],
      [200004, 545002],
      [200004, 545004],
      [200002, 545004],
    ];
    const c = polygonCentroid([square(200000, 545000, 10), hole])!;
    expect(c.area).toBeCloseTo(96);
  });

  it('같은 PNU 건물 여럿: 면적 가중(큰 건물 쪽으로)', () => {
    const a = polygonCentroid([square(0, 0, 10)])!; // 면적 100, 중심 (5,5)
    const b = polygonCentroid([square(20, 0, 20)])!; // 면적 400, 중심 (30,10)
    const c = combineCentroids([a, b])!;
    expect(c.area).toBeCloseTo(500);
    expect(c.cx).toBeCloseTo((100 * 5 + 400 * 30) / 500);
    expect(c.cy).toBeCloseTo((100 * 5 + 400 * 10) / 500);
  });

  it('여러 PNU 단지: 필지 면적으로 다시 가중, 없는 PNU는 건너뛴다', () => {
    const C = (pnu: string, lat: number, lon: number, area: number): PnuCentroid => ({
      pnu,
      lat,
      lon,
      area_m2: area,
      building_count: 2,
      source: 'gis_building',
    });
    const m = new Map([
      ['p1', C('p1', 37.5, 127.0, 300)],
      ['p2', C('p2', 37.504, 127.004, 100)],
    ]);
    const r = mergePnuCentroids(['p1', 'p2', 'p3'], m)!;
    expect(r.lat).toBeCloseTo(37.501, 6);
    expect(r.lon).toBeCloseTo(127.001, 6);
    expect(r.pnus_found).toEqual(['p1', 'p2']);
    expect(r.building_count).toBe(4);
    expect(mergePnuCentroids(['p3'], m)).toBeNull();
  });

  it('경계 박스 밖 검출', () => {
    expect(outsideGangnam(37.5, 127.05)).toBe(false);
    expect(outsideGangnam(37.6, 127.05)).toBe(true);
    expect(outsideGangnam(37.5, 126.9)).toBe(true);
    expect(outsideGangnam(null, null)).toBe(false);
  });
});

describe('build-coords: SHP·DBF 읽기와 PNU 열 검사', () => {
  it('폴리곤 레코드(유형 5)에서 고리를 읽는다', () => {
    const pts: [number, number][] = [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ];
    const buf = Buffer.alloc(44 + 4 + 16 * pts.length);
    buf.writeInt32LE(5, 0);
    buf.writeInt32LE(1, 36);
    buf.writeInt32LE(pts.length, 40);
    buf.writeInt32LE(0, 44);
    pts.forEach(([x, y], i) => {
      buf.writeDoubleLE(x, 48 + 16 * i);
      buf.writeDoubleLE(y, 56 + 16 * i);
    });
    expect(readShpPolygon(buf, 0)).toEqual([pts]);
    const nul = Buffer.alloc(4);
    expect(readShpPolygon(nul, 0)).toBeNull();
  });

  it('SHX 위치와 DBF 머리·ASCII 열', () => {
    const shx = Buffer.alloc(116);
    shx.writeInt32BE(50, 100); // 100바이트
    shx.writeInt32BE(80, 108);
    expect(readShxOffsets(shx)).toEqual([100, 160]);

    const fields = [
      ['A0', 'N', 3],
      ['A2', 'C', 19],
    ] as const;
    const headLen = 32 + 32 * fields.length + 1;
    const head = Buffer.alloc(headLen);
    head.writeUInt32LE(1, 4);
    head.writeUInt16LE(headLen, 8);
    head.writeUInt16LE(1 + 3 + 19, 10);
    fields.forEach(([n, t, l], i) => {
      head.write(n, 32 + 32 * i, 'latin1');
      head.write(t, 32 + 32 * i + 11, 'latin1');
      head[32 + 32 * i + 16] = l;
    });
    head[headLen - 1] = 0x0d;
    const h = readDbfHeader(head);
    expect(h.fields.map((f) => [f.name, f.offset, f.length])).toEqual([
      ['A0', 1, 3],
      ['A2', 4, 19],
    ]);
    const rec = Buffer.from(' 12 1168010100106010001', 'latin1');
    expect(dbfAscii(rec, 0, h.fields[1]!)).toBe('1168010100106010001');
  });

  it('PNU 열이 법정동 코드·지번과 맞는지(열 해석 확인용)', () => {
    expect(pnuConsistent('1168010100106010001', '1168010100', '601-1')).toBe(true);
    expect(pnuConsistent('1168010100106010000', '1168010100', '601')).toBe(true);
    expect(pnuConsistent('1168010100106010001', '1168010100', '601-2')).toBe(false);
    expect(pnuConsistent('1168010100106010001', '1168010600', '601-1')).toBe(false);
  });
});

// ── 공시가격 ─────────────────────────────────────────────────

const testLayout = (): OfficialLayout => ({
  ...readLayout(),
  confirmed: true,
  checked_source: '테스트',
});

describe('load:official', () => {
  it('실제 레이아웃 파일은 아직 확인 전이다(confirmed: false면 결과를 쓰지 않는다)', () => {
    const l = readLayout();
    expect(l.confirmed).toBe(false);
    expect(l.checked_source).toBeNull();
    expect(wantedFile('CO_AP_PRC_20260430_11680.TXT', l)).toBe(true);
    expect(wantedFile('CO_AP_PRC_20260430_11140.TXT', l)).toBe(false);
  });

  it('픽스처(10행: 강남 7·타구 3)를 CP949로 한 줄씩 읽어 강남만 남긴다', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'official-'));
    const file = path.join(dir, 'CO_AP_PRC_20260430_11680.TXT');
    const text = fs.readFileSync(path.join(FIX, 'official', 'CO_AP_PRC_sample.txt'), 'utf8');
    fs.writeFileSync(file, iconv.encode(text, 'cp949'));
    const units: OfficialUnit[] = [];
    const r = await streamOfficialFile(file, testLayout(), (u) => units.push(u));
    fs.rmSync(dir, { recursive: true, force: true });
    expect(r).toMatchObject({ rows: 10, kept: 7, invalid: 0 });
    expect(units.every((u) => u.bjd_code.startsWith('11680'))).toBe(true);
    // 열 매핑·원 → 만 원 반올림·층
    expect(units[0]).toMatchObject({
      pnu: '1168010100106010023',
      complex_name: '테스트빌라',
      dong: '',
      ho: '204',
      floor: 2,
      area_m2: 43.48,
      price_man: 24800, // 248,004,999원 → 24,800.4999만 → 24,800
      building_pk: '1000000001',
      base_year: 2026,
    });
    expect(units[1]!.price_man).toBe(125001); // 1,250,005,000원 → 125,000.5만 → 125,001
    expect(units[2]).toMatchObject({ dong: '101', floor: 3, building_pk: null });
    // 대지 구분 5(블록·특수지로 보임)는 PNU를 만들지 않는다
    expect(units[4]).toMatchObject({ complex_name: '블록단지', pnu: null });
    // 층 열이 비면 호에서 꺼낸다(못 읽으면 null)
    expect(units[6]).toMatchObject({ ho: 'B01', floor: null });
  });

  it('층 추출·반올림·면적 묶음', () => {
    expect(floorFromHo('1203')).toBe(12);
    expect(floorFromHo('101')).toBe(1);
    expect(floorFromHo('B101')).toBe(-1);
    expect(floorFromHo('관리실')).toBeNull();
    expect(wonToMan(248_004_999)).toBe(24800);
    expect(wonToMan(248_005_000)).toBe(24801);
    expect(areaBucket(84.9)).toBe(84);
    expect(areaBucket(83.4)).toBe(84);
  });

  it('헤더 있는 CSV(data.go.kr 판본)는 열 이름으로 찾고, 없으면 빠진 열을 알려 준다', () => {
    const l: OfficialLayout = {
      ...testLayout(),
      delimiter: ',',
      header: true,
      column_count: null,
      fields: {
        base_year: { name: '기준연도' },
        bjd_code: { name: '법정동코드' },
        land_type: { name: '특수지구분' },
        main_no: { name: '본번' },
        sub_no: { name: '부번' },
        complex_name: { name: '단지명' },
        ho: { name: '호명' },
        area_m2: { name: '전용면적' },
        price_won: { name: '공시가격' },
      },
    };
    const header = splitLine(
      '기준연도,법정동코드,특수지구분,본번,부번,단지명,호명,전용면적,공시가격',
      ',',
    );
    const { cols, missing } = resolveColumns(l, header);
    expect(missing).toEqual([]);
    const r = parseRow(
      splitLine('2026,1168010600,1,1014,3,"대치삼성",1203,84.9,"1,250,000,000"', ','),
      cols,
      l,
    );
    expect(r).toMatchObject({
      kind: 'unit',
      unit: { pnu: '1168010600110140003', floor: 12, price_man: 125000 },
    });
    expect(resolveColumns(l, ['기준연도']).missing.length).toBeGreaterThan(0);
  });

  it('단지 연결: PNU 하나면 연결, 한 PNU에 단지가 둘이면 이름 정규화로 가린다', () => {
    const link = makeLinker([
      { complex_id: 'kapt:A1', name: '대치삼성아파트', pnus: ['1168010600110140003'] },
      { complex_id: 'aptseq:9', name: '다른이름', pnus: ['1168010600110140003'] },
      { complex_id: 'kapt:B1', name: '테스트빌라', pnus: ['1168010100106010023'] },
    ]);
    expect(link({ pnu: '1168010100106010023', complex_name: '아무이름' })).toEqual({
      complex_id: 'kapt:B1',
      method: 'pnu',
    });
    expect(link({ pnu: '1168010600110140003', complex_name: '대치삼성' })).toEqual({
      complex_id: 'kapt:A1',
      method: 'pnu_name',
    });
    expect(link({ pnu: '1168010600110140003', complex_name: '전혀다름' })).toMatchObject({
      complex_id: null,
      reason: 'ambiguous',
    });
    expect(link({ pnu: null, complex_name: 'x' })).toMatchObject({ reason: 'no_pnu' });
    expect(link({ pnu: '1168010600199990000', complex_name: 'x' })).toMatchObject({
      reason: 'no_complex',
    });
  });

  it('요약: 단지×면적 묶음×층 중앙값, 단지×평형대 중앙값', () => {
    const u = (
      area: number,
      floor: number | null,
      price: number,
      id: string | null = 'kapt:A1',
    ) => ({
      complex_id: id,
      area_m2: area,
      floor,
      price_man: price,
    });
    const units = [
      u(84.9, 12, 100),
      u(84.5, 12, 200),
      u(84.1, 12, 300),
      u(59, 3, 50),
      u(84, 1, 9, null),
    ];
    expect(summarizeByBucket(units)).toEqual([
      {
        complex_id: 'kapt:A1',
        area_bucket_m2: 60,
        area_band: '20',
        floor: 3,
        units: 1,
        median_price_man: 50,
      },
      {
        complex_id: 'kapt:A1',
        area_bucket_m2: 84,
        area_band: '30',
        floor: 12,
        units: 3,
        median_price_man: 200,
      },
    ]);
    expect(summarizeByBand(units).map((r) => [r.area_band, r.units, r.median_price_man])).toEqual([
      ['20', 1, 50],
      ['30', 3, 200],
    ]);
  });
});

// ── 매칭: 브랜드 표기·rtms_only·주상복합 ─────────────────────

describe('브랜드 표기 정규화(brand-map.yaml)', () => {
  const rules = readNameRules();
  it('brand-map.yaml에 11개 브랜드가 있다', () => {
    expect(new Set(readBrandMap().map((b) => b.to)).size).toBe(11);
  });
  it.each([
    ['테헤란 IPARK', '테헤란아이파크'],
    ['삼성 I-PARK', '삼성아이파크'],
    ['도곡 아이-파크', '도곡아이파크'],
    ['역삼 PRUGIO', '역삼푸르지오'],
    ['RAEMIAN 대치팰리스', '래미안대치팰리스'],
    ['개포 XI', '개포자이'],
    ['HILLSTATE 역삼', '힐스테이트역삼'],
    ['청담2차e편한세상', '청담2차이편한세상'],
    ['청담 e-편한세상', '청담이편한세상'],
    ['E편한세상 논현', '이편한세상논현'],
    ['THE SHARP 도곡', '더샵도곡'],
    ['더# 역삼', '더샵역삼'],
    ['LOTTE CASTLE 청담', '롯데캐슬청담'],
    ['ACRO 리버', '아크로리버'],
    ['THE H 개포', '디에이치개포'],
    ['CENTREVILLE 대치', '센트레빌대치'],
  ])('%s ≡ %s', (a, b) => {
    expect(normalizeName(a, rules)).toBe(normalizeName(b, rules));
  });
  it('영문은 단어 경계에서만 바꾼다(THE HILL·LUXI는 그대로)', () => {
    expect(normalizeName('THE HILL', rules)).toBe('thehill');
    expect(normalizeName('LUXI', rules)).toBe('luxi');
    expect(normalizeName('SK VIEW', rules)).toBe('skview');
  });
});

describe('단지 범위', () => {
  it('rtms_only 단지: aptseq:{aptSeq}, 가장 많이 쓰인 이름, 세대수·승인일 없음', () => {
    const c = rtmsOnlyComplex({
      apt_seq: '11680-77',
      names: ['역삼빌', '역삼빌아파트'],
      bjd_code: '1168010100',
      jibun: '601-23',
      pnu: '1168010100106010023',
      build_year: 1999,
      trade_count: 4,
      rent_count: 2,
    });
    expect(c).toMatchObject({
      complex_id: 'aptseq:11680-77',
      source: 'rtms_only',
      kapt_code: null,
      kapt_type: null,
      name: '역삼빌',
      build_year: 1999,
      coord_pnus: ['1168010100106010023'],
    });
  });
  it('주상복합은 포함, 그 밖 분류는 제외', () => {
    expect(INCLUDED_KAPT_TYPES).toEqual(['아파트', '주상복합']);
  });
});

// ── 골드셋 ──────────────────────────────────────────────────

const item = (seq: string, checked: boolean | null = null, method = 'pnu_name'): GoldsetItem => ({
  apt_seq: seq,
  trade_name: `거래 ${seq}`,
  kapt_name: `K "${seq}"`,
  kapt_code: `A${seq}`,
  pnu: '1168010600110140003',
  match_method: method,
  trade_count: 3,
  human_checked: checked,
  note: '',
});

describe('골드셋', () => {
  it('내보내기 YAML: 원본 스키마를 지키고 확인값·메모만 바뀐다', () => {
    const items = [item('1'), item('2'), item('3')];
    const out = applyReviews(items, {
      '1': { human_checked: true, note: '' },
      '2': { human_checked: false, note: '이름이 다름: "가" vs 나' },
    });
    const parsed = GoldsetFileSchema.parse(YAML.parse(goldsetToYaml(out)));
    expect(parsed.items).toEqual(out);
    const fixed = (x: GoldsetItem) => ({ ...x, human_checked: 'x', note: 'x' });
    expect(parsed.items.map(fixed)).toEqual(items.map(fixed));
    expect(parsed.items.map((x) => x.human_checked)).toEqual([true, false, null]);
  });

  it('P5.1 파일(확인 전을 false로 둔 것)은 메모 없는 false를 null로 옮기고, 새 항목을 더한다', () => {
    const legacy =
      '# 옛 머리\nitems:\n' +
      '  - { apt_seq: "1", trade_name: a, kapt_name: a, kapt_code: A1, pnu: "1168010600110140003", match_method: pnu_name, trade_count: 3, human_checked: false, note: "" }\n' +
      '  - { apt_seq: "2", trade_name: b, kapt_name: b, kapt_code: A2, pnu: null, match_method: bjd_name, trade_count: 1, human_checked: false, note: "틀림" }\n';
    expect(isLegacyGoldset(legacy)).toBe(true);
    const add = [{ ...item('9') }, { ...item('1') }];
    const r = updateGoldset(legacy, add, 3);
    expect(r.migrated).toBe(1);
    expect(r.added).toBe(1);
    expect(r.items.map((x) => [x.apt_seq, x.human_checked])).toEqual([
      ['1', null],
      ['2', false],
      ['9', null],
    ]);
    // 새 형식은 다시 옮기지 않는다
    const again = updateGoldset(goldsetToYaml(r.items), [], 3);
    expect(again.migrated).toBe(0);
    expect(again.items).toEqual(r.items);
  });

  it('eval:matching 정확도: true/false만 센다, 확인 0건이면 검수 전', () => {
    const none = goldsetAccuracy([item('1'), item('2')]);
    expect(none.accuracy).toBeNull();
    expect(reportMarkdown([item('1')], none, 'now')).toContain('검수 전');
    const items = [item('1', true), item('2', true), item('3', false, 'bjd_name'), item('4', null)];
    const acc = goldsetAccuracy(items);
    expect(acc).toMatchObject({ total: 4, checked: 3, correct: 2, wrong: 1 });
    expect(acc.accuracy).toBeCloseTo(2 / 3);
    expect(acc.by_method).toEqual({
      pnu_name: { checked: 2, correct: 2 },
      bjd_name: { checked: 1, correct: 0 },
    });
    const md = reportMarkdown(items, acc, 'now');
    expect(md).toContain('66.7%');
    expect(md).toContain('| 3 |');
  });

  it('실제 골드셋 파일이 스키마를 지킨다', () => {
    const text = fs.readFileSync(path.join(ROOT, 'evals', 'goldset', 'complexes.yaml'), 'utf8');
    expect(isLegacyGoldset(text)).toBe(false);
    expect(() => GoldsetFileSchema.parse(YAML.parse(text))).not.toThrow();
  });
});

// ── 원칙: 브이월드 지오코더 좌표를 쓰지 않는다 ───────────────

function* jsonFiles(dir: string): Generator<string> {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* jsonFiles(p);
    else if (e.name.endsWith('.json')) yield p;
  }
}

function* objectsWithLat(v: unknown): Generator<Record<string, unknown>> {
  if (Array.isArray(v)) for (const x of v) yield* objectsWithLat(x);
  else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('lat' in o && o.lat !== null && o.lat !== undefined) yield o;
    for (const x of Object.values(o)) yield* objectsWithLat(x);
  }
}

describe('원칙: 좌표 출처', () => {
  it('public/data 어디에도 coord_source가 gis_building이 아닌 좌표가 없다(의심 목록 제외)', () => {
    let n = 0;
    // P13: public/data/map/은 원본 지도 스냅샷(좌표 = 필지 경계 대표점·원자료 좌표, docs/map-inventory.md 4절). 지오코더 흔적은 아래·map:export가 검사
    const MAP_DIR = path.join(ROOT, 'public', 'data', 'map');
    for (const f of [...jsonFiles(path.join(ROOT, 'public', 'data'))].filter((x) => !x.startsWith(MAP_DIR))) {
      const data = JSON.parse(fs.readFileSync(f, 'utf8')) as unknown;
      // P18: 중개사무소 좌표는 원자료 X·Y(UTM-K)를 바꾼 값이고 파일 머리에 그 출처를 적는다(지오코더 아님)
      if (path.basename(f) === 'brokers.json') {
        expect((data as { coord_source?: string }).coord_source).toBe('source_xy_utmk');
        continue;
      }
      // P50 D146: 단지 대표점 = S13 지도와 같은 joinComplexes 결과(원본 지도 단지 대표점 public/data/map 또는 GIS 건물 중심점) — 점마다 source로 출처를 적는다
      if (path.basename(f) === 'complex-points.json') {
        const pf = data as { basis?: string; points?: Record<string, { source?: string }> };
        expect(pf.basis).toBe('join_complexes');
        // DS8 D521: 채운 점(연속지적도 필지 도형 중심, area_center)도 이 파일에 — 지오코더 아님
        for (const p of Object.values(pf.points ?? {})) expect(['map_origin', 'gis_center', 'area_center']).toContain(p.source);
        continue;
      }
      // A03: 단지 마스터 center·단지별 사실 파일 complex.center = 위 complex-points.json 점 그대로(출처 source·basis를 점마다 적음, 지오코더 아님)
      if (path.basename(f) === 'complex-master.json' || f.includes(`${path.sep}complex-facts${path.sep}`)) {
        // DS5-4 D490: 채운 점은 area_center(연속지적도 필지 도형 중심 — complex-points-filled.json, 지오코더 아님)
        for (const o of objectsWithLat(data)) expect(['map_origin', 'gis_center', 'area_center'], path.relative(ROOT, f)).toContain(o.source ?? o.basis);
        continue;
      }
      // DS5-4 D490: 채운 점 파일 — 점마다 source area_center, basis parcel_center
      if (path.basename(f) === 'complex-points-filled.json') {
        const pf = data as { basis?: string; points?: Record<string, { source?: string }> };
        expect(pf.basis).toBe('parcel_center');
        for (const p of Object.values(pf.points ?? {})) expect(p.source).toBe('area_center');
        continue;
      }
      for (const o of objectsWithLat(data)) {
        if ('reason' in o) continue; // stats.json 의심 목록(좌표를 쓰지 않은 값)
        n++;
        expect(o.coord_source, `${path.relative(ROOT, f)} ${String(o.name ?? '')}`).toBe(
          'gis_building',
        );
      }
    }
    expect(n).toBeGreaterThan(0);
  });

  it('브이월드 지오코더 결과 파일이 작업 트리에 없다', () => {
    for (const f of ['geocode-cache.json', 'geocode.json']) {
      expect(fs.existsSync(path.join(ROOT, 'data-src', 'derived', f))).toBe(false);
    }
    expect(fs.existsSync(path.join(ROOT, 'scripts', 'geocode-complexes.ts'))).toBe(false);
    expect(
      fs.existsSync(path.join(ROOT, 'tests', 'fixtures', 'vworld', 'geocode-road-ok.json')),
    ).toBe(false);
    for (const f of jsonFiles(path.join(ROOT, 'public', 'data'))) {
      expect(fs.readFileSync(f, 'utf8')).not.toMatch(/지오코더|api\.vworld\.kr\/req\/address/);
    }
  });
});
