/**
 * P18 순수 함수 테스트
 * - A: check:dist 상한 200KB·첫 화면 묶음 엔진 검사·화면 묶음 크기
 * - B: S13 숫자 이름, 서울 학원 전환 규칙(80%), 금지어 예외 목록
 * - C: 중개사무소 필드 매핑·상태/행정처분 제외(경계)·좌표 변환·PNU·인접 동·brokersNear
 * - E: 통화 준비 스위치 기본값·대본(꺼진 항목 없음, 질문 순서, 숫자 규칙 값 없음)
 * - F: 기록 검증·호가 위치·㎡당 비교·다음 연락·300건·CSV
 * - G: 흐름 경로·완료 조건·progress 100%
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ENTRY_ENGINE_ALLOW,
  FIRST_SCREEN_JS_BUDGET_KB,
  entryEngineModules,
  type ChunkInfo,
} from '../scripts/check-dist';
import {
  S13_ALL_MATCH_LABEL,
  S13_ALL_MATCH_SUFFIX,
  S13_EDU_ONLY_LABEL,
  S13_EDU_ONLY_SUFFIX,
  S13_MATCH_CHIP,
  s13MatchLegend,
} from '../src/lib/s13Model';
import { SEOUL_ACADEMY_SWITCH_RATE, chooseAcademySource } from '../scripts/education/parse';
import { parseSeoulAcademies } from '../scripts/education/fetch-seoul-academies';
import { PROPER_NOUN_TEXT_ALLOW, stripAllowedNouns } from '../src/config/wordingAllowlist';
import { FORBIDDEN_WORDS, forbiddenIn } from '../src/lib/wording';
import {
  BROKER_FIELDS,
  bjdAdjacency,
  inDisposition,
  mapBrokerRow,
  normalizePhone,
  pnuOf,
  selectBrokers,
} from '../scripts/brokers/parse';
import { utmkToWgs84 } from '../scripts/lib/utmk';
import { haversineM } from '../src/engine/geoDistance';
import { brokersNear, sortNearBrokers, BROKER_SORT_LABEL, type BrokerLike } from '../src/engine/brokersNear';
import { BrokersFileSchema, mergeBrokers, telHref } from '../src/data/brokers';
import {
  BASE_QUESTIONS,
  addCustomQuestion,
  buildCallScript,
  conditionItems,
  defaultQuestions,
  moveQuestion,
  scriptText,
  speakMan,
  withJyo,
  withRo,
  type ScriptContext,
} from '../src/lib/callScript';
import { DEFAULT_SPEAK, CALL_LOGS_MAX, addCallLogTo, toggleContactIn, type CallLog } from '../src/store/contacts';
import {
  CSV_BOM,
  CSV_HEADER,
  askingPosition,
  callLogsCsv,
  callLogsFileName,
  csvCell,
  nextContacts,
  pricePosition,
  unaskedFields,
  validateCallLog,
} from '../src/lib/callLog';
import {
  buildPath,
  callLogsDone,
  callPrepDone,
  contactsDone,
  entryBlock,
  isNextBlocked,
  nextScreen,
  progress,
} from '../src/engine/flow';
import { useAnalysisStore } from '../src/store/analysis';

// ── A ────────────────────────────────────────────────────────

const chunk = (file: string, modules: string[], extra: Partial<ChunkInfo> = {}): ChunkInfo => ({
  file,
  isEntry: false,
  imports: [],
  dynamicImports: [],
  facade: null,
  modules,
  ...extra,
});

describe('P18 A 첫 화면 JS', () => {
  // A01 F-5: 첫 화면이 새 `/`로 바뀌어 상한을 A01 직전 크기 113.66KB로 낮췄다
  it('상한 90.7KB(DS8 D524 — A13 102.8KB에서 낮춤, DS9 유지)', () => expect(FIRST_SCREEN_JS_BUDGET_KB).toBe(90.7));
  it('첫 화면 묶음(엔트리 + 정적 import)의 엔진 파일을 찾는다(flow·types는 허용, 동적 import는 제외)', () => {
    const chunks = [
      chunk('index.js', ['src/main.tsx', 'src/engine/flow.ts'], { isEntry: true, imports: ['shared.js'], dynamicImports: ['S09.js'] }),
      chunk('shared.js', ['src/store/analysis.ts']),
      chunk('S09.js', ['src/engine/loan.ts', 'src/engine/opportunity.ts']),
    ];
    expect(entryEngineModules(chunks)).toEqual([]);
    chunks[1]!.modules.push('src/engine/regions.ts');
    expect(entryEngineModules(chunks)).toEqual(['src/engine/regions.ts']);
    expect(ENTRY_ENGINE_ALLOW).toContain('src/engine/flow.ts');
  });
  it('빌드 결과(있으면): 첫 화면 묶음에 loan·opportunity·fundingMix·regions 엔진이 없다', () => {
    const report = path.resolve(__dirname, '../.vite/chunk-report.json');
    if (!fs.existsSync(report)) return;
    const { chunks } = JSON.parse(fs.readFileSync(report, 'utf8')) as { chunks: ChunkInfo[] };
    expect(entryEngineModules(chunks)).toEqual([]);
    const s15 = chunks.find((c) => c.facade?.endsWith('S15BrokersPage.tsx'));
    expect(s15).toBeTruthy();
  });
});

// ── B ────────────────────────────────────────────────────────

describe('P18 B-1 S13 숫자 이름', () => {
  it('두 이름과 범례', () => {
    expect(`${S13_EDU_ONLY_LABEL} 3곳${S13_EDU_ONLY_SUFFIX}`).toBe('교육 조건만 만족한 단지 3곳(가격 무관)');
    expect(`${S13_ALL_MATCH_LABEL} 2곳${S13_ALL_MATCH_SUFFIX}`).toBe(
      '가격·교육 조건을 모두 만족한 단지 2곳(추정 중심 기준)',
    );
    expect(s13MatchLegend(true)).toBe(S13_ALL_MATCH_LABEL);
    expect(s13MatchLegend(false)).toBe(S13_MATCH_CHIP);
  });
});

describe('P18 B-2 학원 출처 전환(80%)', () => {
  it('위치 비율 80% 이상(경계 포함)이면 1순위, 아니면 2순위 유지 + 사유', () => {
    expect(SEOUL_ACADEMY_SWITCH_RATE).toBe(0.8);
    expect(chooseAcademySource({ total: 100, located: 80 }).use).toBe('seoul');
    const keep = chooseAcademySource({ total: 100, located: 79 });
    expect(keep.use).toBe('sdsc2');
    expect(keep.reason).toMatch(/79\.0% < 80%/);
    expect(chooseAcademySource(null).use).toBe('sdsc2');
  });
  it('서울시 학원 교습소정보: 운영 중(개원)만, X·Y → WGS84', () => {
    const { items, closed } = parseSeoulAcademies([
      { PEI_DSGN_NO: '1', PEI_NM: 'A학원', PEI_TRNG_NM: '학원', FLD_NM: '입시', REG_STTS_NM: '개원', STDG_CD: '1168010600', X: '958683.979612', Y: '1944539.433891' },
      { PEI_DSGN_NO: '2', PEI_NM: 'B학원', REG_STTS_NM: '폐원', STDG_CD: '1168010600' },
      { PEI_DSGN_NO: '3', PEI_NM: 'C교습소', PEI_TRNG_NM: '교습소', REG_STTS_NM: '개원', STDG_CD: '1168010600', X: '', Y: '' },
    ]);
    expect(items.map((i) => i.id)).toEqual(['1', '3']);
    expect(closed).toEqual({ 폐원: 1 });
    expect(items[0]!.lat).not.toBeNull();
    expect(items[1]!.lat).toBeNull();
  });
});

describe('P18 B-3 금지어 예외 목록', () => {
  it('기관명 예외는 wordingAllowlist 한 곳에서, 검사 전에 지운다', () => {
    expect(PROPER_NOUN_TEXT_ALLOW).toContain('한국교육시설안전원');
    expect(forbiddenIn('출처: 한국교육시설안전원 학구도')).toEqual([]);
    expect(stripAllowedNouns('한국교육시설안전원 안전')).toBe(' 안전');
    expect(forbiddenIn('안전한 선택')).toEqual(['안전']);
  });
  it('P18 금지어: 추천 중개사·우수·최저 수수료·협상 팁', () => {
    for (const w of ['추천 중개사', '우수', '최저 수수료', '협상 팁']) expect(FORBIDDEN_WORDS).toContain(w as never);
    expect(forbiddenIn('우수 사무소')).toEqual(['우수']);
  });
});

// ── C ────────────────────────────────────────────────────────

/** 실제 aiBrkpg 응답 모양(2026-11-16) — 값은 지어낸 것 */
const RAW = (p: Record<string, string> = {}): Record<string, unknown> => ({
  SYS_REG_NO: '116802026000001',
  SGG_CD: '11680',
  STDG_CD: '1168010100',
  CGG_CD: '강남구',
  LGL_DONG_NM: '역삼동',
  LOTNO_SE: '1',
  MNO: '0823',
  SNO: '0022',
  ADDR: '서울특별시 강남구 테헤란로 128 3층 (역삼동)',
  REST_BRKR_INFO: '11680-2026-00001',
  MDT_BSNS_NM: '홍길동',
  BZMN_CONM: '가나공인중개사사무소',
  TELNO: '025551234',
  STTS_SE: '영업중',
  INQ_CNT: '1',
  ROAD_CD: '116803122010',
  BLDG: '0',
  BMNO: '00128',
  BSNO: '00000',
  X: '958683.979612',
  Y: '1944539.433891',
  ...p,
});

describe('P18 C 중개사무소 가공', () => {
  it('필드 매핑(픽스처)', () => {
    expect(Object.values(BROKER_FIELDS)).toContain('REST_BRKR_INFO');
    const b = mapBrokerRow(RAW())!;
    expect(b).toMatchObject({
      id: '11680-2026-00001',
      reg_no: '11680-2026-00001',
      name: '가나공인중개사사무소',
      rep_name: '홍길동',
      phone: '02-555-1234',
      bjd_code: '1168010100',
      pnu: '1168010100108230022',
      status: '영업중',
    });
    expect(mapBrokerRow(RAW({ MDT_BSNS_NM: '' }))!.rep_name).toBeNull();
    expect(mapBrokerRow(RAW({ ADDR: ' ' }))).toBeNull();
  });
  it('상태·강남구 밖·주소 없음 제외 건수(시군구는 강남구인데 법정동이 다른 구인 행도 밖)', () => {
    const r = selectBrokers(
      [
        RAW(),
        RAW({ REST_BRKR_INFO: 'b', STTS_SE: '휴업' }),
        RAW({ REST_BRKR_INFO: 'c', STTS_SE: '업무정지' }),
        RAW({ REST_BRKR_INFO: 'd', SGG_CD: '11650', STDG_CD: '1165010100' }),
        RAW({ REST_BRKR_INFO: 'e', STDG_CD: '1117013100' }),
        RAW({ REST_BRKR_INFO: 'f', ADDR: '' }),
        RAW(),
      ],
      '2026-11-16',
    );
    expect(r.brokers.map((b) => b.id)).toEqual(['11680-2026-00001']);
    expect(r.excluded).toEqual({
      not_open: 2,
      not_open_by_status: { 휴업: 1, 업무정지: 1 },
      disposition: 0,
      outside_sgg: 2,
      no_address: 1,
      duplicate_reg_no: 1,
    });
  });
  it('행정처분 기간: 시작일·종료일 당일은 기간 안', () => {
    expect(inDisposition('2026-11-16', '2026-12-01', '2026-11-16')).toBe(true);
    expect(inDisposition('2026-11-01', '2026-11-16', '2026-11-16')).toBe(true);
    expect(inDisposition('2026-11-01', '2026-11-15', '2026-11-16')).toBe(false);
    expect(inDisposition('2026-11-17', '2026-12-01', '2026-11-16')).toBe(false);
    expect(inDisposition(null, null, '2026-11-16')).toBe(false);
    expect(inDisposition('2026-11-01', null, '2026-11-16')).toBe(true);
  });
  it('좌표 변환 UTM-K(GRS80) → WGS84: 테헤란로 128 원자료 X·Y가 같은 PNU의 GIS 건물 중심점에서 20m 안', () => {
    const p = utmkToWgs84('958683.979612', '1944539.433891')!;
    // 1168010100108230022 GIS 건물 중심점(data-src/derived/pnu-centroids.json): 37.499135, 127.032609
    expect(haversineM(p.lon, p.lat, 127.032609, 37.499135)).toBeLessThan(20);
    expect(utmkToWgs84('0', '0')).toBeNull();
    expect(utmkToWgs84('', '')).toBeNull();
  });
  it('PNU 변환(일반·산, 부번 0)', () => {
    expect(pnuOf('1168010100', '1', '0823', '0022')).toBe('1168010100108230022');
    expect(pnuOf('1168010100', '2', '12', '')).toBe('1168010100200120000');
    expect(pnuOf('1168010100', '3', '1', '0')).toBeNull();
    expect(pnuOf('11680', '1', '1', '0')).toBeNull();
  });
  it('전화번호는 하이픈만(숫자는 그대로), 가림 표시는 없음', () => {
    expect(normalizePhone('02-555-1234')).toBe('02-555-1234');
    expect(normalizePhone('0215881234')).toBe('02-1588-1234');
    expect(normalizePhone('01012345678')).toBe('010-1234-5678');
    expect(normalizePhone('888-7776')).toBe('888-7776');
    expect(normalizePhone('15881234')).toBe('1588-1234');
    expect(normalizePhone('***')).toBeNull();
    expect(normalizePhone('')).toBeNull();
    // 메모가 섞인 원문은 표시 그대로, tel: 링크는 첫 번호만
    expect(telHref('557-7677(15.06.22.변경)')).toBe('tel:5577677');
    expect(telHref('02-555-1234')).toBe('tel:025551234');
    expect(telHref('***')).toBeNull();
  });
  it('인접 동: 경계가 닿는 동만', () => {
    const sq = (code: string, x0: number) => ({
      properties: { bjd_code: code },
      geometry: { type: 'Polygon', coordinates: [[[x0, 37.5], [x0 + 0.01, 37.5], [x0 + 0.01, 37.51], [x0, 37.51], [x0, 37.5]]] },
    });
    expect(bjdAdjacency([sq('A', 127), sq('B', 127.01), sq('C', 127.05)])).toEqual({ A: ['B'], B: ['A'], C: [] });
  });
  it('결과 파일: 스키마·좌표 출처·점수 필드 없음', () => {
    const file = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/gangnam/brokers.json'), 'utf8'));
    const f = BrokersFileSchema.parse(file);
    expect(f.coord_source).toBe('source_xy_utmk');
    expect(JSON.stringify(file)).not.toMatch(/"(score|rank|rating)"/);
    if (f.status === 'ok') expect(f.brokers.every((b) => b.bjd_code.startsWith('11680'))).toBe(true);
    expect(mergeBrokers([{ id: 'x', name: 'n', phone: null, bjd_code: '1168010100', pnu: null, lon: null, lat: null }], null)[0]).toMatchObject({ reg_no: 'x', address: '' });
  });
});

const B = (id: string, name: string, bjd: string, pnu: string | null, at: [number, number] | null = null): BrokerLike => ({
  id,
  name,
  bjd_code: bjd,
  pnu,
  lon: at ? at[0] : null,
  lat: at ? at[1] : null,
});

describe('P18 C-3 brokersNear', () => {
  const place = { bjd_code: 'D1', pnus: ['P1', 'P2'], lon: 127.0, lat: 37.5 };
  const list = [
    B('1', '다사무소', 'D1', 'P9', [127.001, 37.5]),
    B('2', '가사무소', 'D1', 'P2', [127.005, 37.5]),
    B('3', '나사무소', 'D2', 'P8', [127.002, 37.5]),
    B('4', '라사무소', 'D1', null),
    B('5', '마사무소', 'D3', 'P1'),
  ];
  it('단지 안(PNU 목록) → 같은 동 → 인접 동(켰을 때만)', () => {
    const r = brokersNear(place, list);
    expect(r.items.map((i) => [i.broker.id, i.group])).toEqual([
      ['2', 'in_complex'],
      ['5', 'in_complex'],
      ['1', 'same_dong'],
      ['4', 'same_dong'],
    ]);
    expect(r.counts).toEqual({ in_complex: 2, same_dong: 2, adjacent: 0 });
    const adj = brokersNear(place, list, { includeAdjacent: true, adjacency: { D1: ['D2'] } });
    expect(adj.counts.adjacent).toBe(1);
    expect(brokersNear(place, list, { includeAdjacent: false, adjacency: { D1: ['D2'] } }).counts.adjacent).toBe(0);
  });
  it('거리: 둘 다 좌표가 있을 때만, 하나라도 없으면 null', () => {
    const r = brokersNear(place, list);
    expect(r.items.find((i) => i.broker.id === '4')!.dist_m).toBeNull();
    expect(r.items.find((i) => i.broker.id === '1')!.dist_m).toBeGreaterThan(80);
    const noLoc = brokersNear({ ...place, lon: null, lat: null }, list);
    expect(noLoc.items.every((i) => i.dist_m === null)).toBe(true);
    expect(noLoc.distanceAvailable).toBe(false);
  });
  it('정렬 두 가지: 단지 안 먼저·이름순 / 거리순(거리 없는 곳은 뒤)', () => {
    const r = brokersNear(place, list, { sort: 'distance' });
    expect(r.items.map((i) => i.broker.id)).toEqual(['1', '2', '4', '5']);
    expect(sortNearBrokers(r.items, 'in_complex_first').map((i) => i.broker.id)).toEqual(['2', '5', '1', '4']);
    expect(BROKER_SORT_LABEL.in_complex_first).toBe('단지 안 먼저, 그다음 이름순');
    expect(JSON.stringify(r)).not.toMatch(/score|rank/);
  });
});

// ── E ────────────────────────────────────────────────────────

const CTX = (p: Partial<ScriptContext> = {}): ScriptContext => ({
  brokerName: '가나공인중개사사무소',
  placeName: '은마',
  bandLabel: '30평대',
  assetType: 'apartment',
  use: 'live',
  moveInWhen: '2027년 상반기',
  budgetText: speakMan(237000 / 10),
  hasLoan: true,
  incomeMan: 5500,
  assetsMan: 12000,
  loanProductText: 'OO은행 주택담보대출',
  depositMan: null,
  hasProject: false,
  ...p,
});

describe('P18 E 통화 준비', () => {
  it('받침에 맞는 조사', () => {
    expect(withJyo('가나공인중개사사무소')).toBe('가나공인중개사사무소죠');
    expect(withJyo('강남부동산')).toBe('강남부동산이죠');
    expect(withRo('2억 4천만 원 안팎')).toBe('2억 4천만 원 안팎으로');
    expect(withRo('10억 원 정도')).toBe('10억 원 정도로');
    expect(withRo('서울')).toBe('서울로');
  });
  it('말하기 쉬운 금액', () => {
    expect(speakMan(23700)).toBe('2억 4천만 원 안팎');
    expect(speakMan(100000)).toBe('10억 원 안팎');
    expect(speakMan(9000)).toBe('9천만 원 안팎');
    expect(speakMan(550)).toBe('600만 원 안팎');
  });
  it('스위치 기본값: 단지·활용·입주·예산·대출 이용 켬, 소득·자산·대출 상품·보증금 끔', () => {
    expect(DEFAULT_SPEAK).toEqual({
      complex: true,
      use: true,
      moveIn: true,
      budget: true,
      loan: true,
      income: false,
      assets: false,
      loanProducts: false,
      deposit: false,
    });
    expect(conditionItems(CTX()).map((c) => c.key)).toEqual([
      'complex', 'use', 'moveIn', 'budget', 'loan', 'income', 'assets', 'loanProducts', 'deposit',
    ]);
  });
  it('대본에 꺼진 항목(소득·자산·대출 상품)이 들어가지 않는다', () => {
    const t = scriptText(buildCallScript(CTX(), DEFAULT_SPEAK, defaultQuestions(CTX())));
    expect(t).not.toMatch(/연소득|보유 자산|OO은행|5,500|1억 2천만/);
    expect(t).toMatch(/은마 30평대/);
    expect(t).toMatch(/2027년 상반기/);
    expect(t).toMatch(/대출을 함께 쓸 계획/);
    const all = scriptText(buildCallScript(CTX(), { ...DEFAULT_SPEAK, income: true, assets: true, loanProducts: true }, []));
    expect(all).toMatch(/연소득은 5천만 원 안팎|연소득은 6천만 원 안팎/);
    expect(all).toMatch(/OO은행 주택담보대출/);
    // 단지 끄면 이름도 빠진다
    expect(scriptText(buildCallScript(CTX(), { ...DEFAULT_SPEAK, complex: false }, []))).not.toMatch(/은마/);
  });
  it('조건별 질문: 전세·월세 → 세입자·수요, 사업 연결 → 정비 사업, 오피스텔 → 전입', () => {
    const ids = (c: ScriptContext) => defaultQuestions(c).map((q) => q.id);
    expect(ids(CTX())).toEqual(BASE_QUESTIONS.map((q) => q.id));
    expect(ids(CTX({ use: 'jeonse' }))).toEqual(expect.arrayContaining(['tenant', 'rent_demand']));
    expect(defaultQuestions(CTX({ use: 'wolse' })).find((q) => q.id === 'rent_demand')!.text).toMatch(/월세 수요/);
    expect(ids(CTX({ hasProject: true }))).toContain('project');
    expect(ids(CTX({ assetType: 'officetel' }))).toContain('officetel_resident');
    expect(ids(CTX())).not.toContain('project');
  });
  it('질문 순서 = 대본 순서, 체크 안 한 질문은 빠짐, 직접 추가', () => {
    let qs = defaultQuestions(CTX());
    qs = moveQuestion(qs, 'fee', -1);
    qs = qs.map((q) => (q.id === 'repair' ? { ...q, checked: false } : q));
    qs = addCustomQuestion(qs, '주차는 세대당 몇 대인가요', 'c1');
    const lines = buildCallScript(CTX(), DEFAULT_SPEAK, qs).filter((l) => l.part === 'questions').slice(1);
    const expected = qs.filter((q) => q.checked).map((q) => q.text.replace(/\?$/, '') + '?');
    expect(lines.map((l) => l.text)).toEqual(expected);
    expect(lines.at(-1)!.text).toBe('주차는 세대당 몇 대인가요?');
    expect(lines.some((l) => l.text.includes('수리'))).toBe(false);
    expect(addCustomQuestion(qs, '   ', 'c2')).toHaveLength(qs.length);
  });
  it('대본·질문에 숫자 규칙 값(%·비율)과 협상 문구가 없다', () => {
    const t = scriptText(buildCallScript(CTX({ use: 'jeonse', hasProject: true }), DEFAULT_SPEAK, defaultQuestions(CTX({ use: 'jeonse', hasProject: true }))));
    expect(t).not.toMatch(/%|퍼센트|요율|0\.\d/);
    expect(t).not.toMatch(/깎|협상|떠보/);
    expect(forbiddenIn(t)).toEqual([]);
    const parts = buildCallScript(CTX(), DEFAULT_SPEAK, defaultQuestions(CTX())).map((l) => l.part);
    expect(parts[0]).toBe('greeting');
    expect(parts.at(-1)).toBe('closing');
  });
});

// ── F ────────────────────────────────────────────────────────

const LOG = (p: Partial<CallLog> = {}): CallLog => ({
  id: 'l1',
  brokerId: 'b1',
  complexKey: 'complex:kapt:A',
  callDate: '2026-11-16',
  listing: null,
  askingMan: null,
  unitDong: '',
  unitFloor: '',
  unitFacing: '',
  areaM2: null,
  moveIn: '',
  maintenanceMan: null,
  tenant: null,
  tenantDepositMan: null,
  tenantRentMan: null,
  tenantEnd: '',
  lien: null,
  memo: '',
  nextContactDate: null,
  createdAt: '2026-11-16T01:00:00.000Z',
  ...p,
});

describe('P18 F 통화 기록', () => {
  it('입력 검증', () => {
    expect(validateCallLog(LOG())).toEqual([]);
    expect(validateCallLog(LOG({ callDate: '' }))).toEqual(['통화일을 날짜로 넣어 주세요']);
    expect(validateCallLog(LOG({ askingMan: -1 }))[0]).toMatch(/호가/);
    expect(validateCallLog(LOG({ memo: 'x'.repeat(1001) }))[0]).toMatch(/1,000자/);
    expect(validateCallLog(LOG({ brokerId: '' }))).toContain('중개사무소를 골라 주세요');
  });
  it('호가 위치: 안(경계 포함)·위·아래', () => {
    expect(pricePosition(200000, 200000, 240000).kind).toBe('inside');
    expect(pricePosition(240000, 200000, 240000).text).toBe('추정 범위(20억~24억 원) 안');
    const up = pricePosition(264000, 200000, 240000);
    expect(up).toMatchObject({ kind: 'above', pct: 10 });
    expect(up.text).toBe('추정 범위(20억~24억 원)보다 10% 위');
    expect(pricePosition(190000, 200000, 240000)).toMatchObject({ kind: 'below', pct: 5 });
    expect(forbiddenIn(up.text)).toEqual([]);
  });
  it('면적이 다른 평형대면 ㎡당 값으로 비교하고 그 사실을 적는다', () => {
    const p = askingPosition({ askingMan: 150000, areaM2: 60, areaBandOfInput: '20', estimateBand: '30', low: 200000, high: 240000, perM2: { low: 2000, high: 2400 } });
    expect(p.kind).toBe('above');
    expect(p.text).toMatch(/㎡당/);
    expect(p.text).toMatch(/면적이 달라 ㎡당 값으로 비교/);
    const same = askingPosition({ askingMan: 210000, areaM2: 84, areaBandOfInput: '30', estimateBand: '30', low: 200000, high: 240000, perM2: { low: 2000, high: 2400 } });
    expect(same.kind).toBe('inside');
  });
  it('다음 연락: 오늘 포함 이후는 날짜순, 지난 것은 따로', () => {
    const r = nextContacts(
      [
        LOG({ id: 'a', nextContactDate: '2026-11-20' }),
        LOG({ id: 'b', nextContactDate: '2026-11-16' }),
        LOG({ id: 'c', nextContactDate: '2026-11-10' }),
        LOG({ id: 'd', nextContactDate: null }),
      ],
      '2026-11-16',
    );
    expect(r.upcoming.map((l) => l.id)).toEqual(['b', 'a']);
    expect(r.past.map((l) => l.id)).toEqual(['c']);
  });
  it('아직 못 물어봄: 체크한 질문의 기록 칸이 비었을 때', () => {
    expect(unaskedFields(LOG({ listing: 'yes' }), ['listing', 'asking', 'repair'])).toEqual(['askingMan']);
  });
  it('300건 제한: 차면 full, 확인 뒤에는 오래된 것부터 지우고 추가', () => {
    const many = Array.from({ length: CALL_LOGS_MAX }, (_, i) => LOG({ id: `x${i}`, createdAt: `2026-01-01T00:00:${String(i % 60).padStart(2, '0')}.${String(i).padStart(3, '0')}Z` }));
    expect(addCallLogTo(many, LOG({ id: 'new' })).result).toBe('full');
    const r = addCallLogTo(many, LOG({ id: 'new', createdAt: '2026-12-01T00:00:00.000Z' }), true);
    expect(r.list).toHaveLength(CALL_LOGS_MAX);
    expect(r.list.at(-1)!.id).toBe('new');
    expect(r.list.some((l) => l.id === 'x0')).toBe(false);
  });
  it('CSV: BOM·머리줄·쉼표·따옴표·줄바꿈 이스케이프', () => {
    const csv = callLogsCsv([LOG({ memo: '1층, "남향"\n다음 주', askingMan: 210000, listing: 'yes' })], {
      place: () => '은마 30평대',
      broker: () => '가나, 공인중개사',
    });
    expect(csv.startsWith(CSV_BOM)).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toBe(CSV_HEADER.join(','));
    expect(csv).toContain('"가나, 공인중개사"');
    expect(csv).toContain('"1층, ""남향""\n다음 주"');
    expect(csvCell('평범')).toBe('평범');
    expect(callLogsFileName('2026-11-16')).toBe('propedia-통화기록-20261116.csv');
  });
  it('담기 토글과 전부 지우기(즐겨찾기는 남음)', () => {
    expect(toggleContactIn([], 'k', 'b', 'now')).toHaveLength(1);
    expect(toggleContactIn([{ complexKey: 'k', brokerId: 'b', addedAt: 'x' }], 'k', 'b', 'now')).toHaveLength(0);
    const st = useAnalysisStore.getState();
    useAnalysisStore.setState({
      favorites: [{ key: 'complex:x', kind: 'complex', id: 'x', bjd_code: '1168010600', added_at: 'x', order: 0 }],
      contactPlan: [{ complexKey: 'complex:x', brokerId: 'b', addedAt: 'x' }],
      callLogs: [LOG()],
    });
    st.saveCallPrep('b', 'complex:x', { speakToggles: DEFAULT_SPEAK, moveInWhen: '', budgetText: '', questions: [] });
    useAnalysisStore.getState().clearContacts();
    const s = useAnalysisStore.getState();
    expect(s.callLogs).toEqual([]);
    expect(s.contactPlan).toEqual([]);
    expect(s.callPrep).toEqual({});
    expect(s.favorites).toHaveLength(1);
  });
});

// ── G ────────────────────────────────────────────────────────

describe('P18 G 흐름', () => {
  it('S14 → S15 → S16 → S17, 준비 중 없음', () => {
    const st = { loanChoice: 'none' as const, favorites: 1, contacts: 1, callPrepOpened: true };
    expect(buildPath(st).screens.slice(-4)).toEqual(['S14', 'S15', 'S16', 'S17']);
    expect(nextScreen(st, 'S14')).toBe('S15');
    expect(nextScreen(st, 'S15')).toBe('S16');
    expect(nextScreen(st, 'S16')).toBe('S17');
    expect(nextScreen(st, 'S17')).toBeUndefined();
    for (const id of ['S15', 'S16', 'S17'] as const) expect(entryBlock(st, id)).toBeNull();
  });
  it('완료 조건: S15 담은 사무소 1곳 이상, S16 준비 화면을 연 적 있음, S17 기록 1건 이상', () => {
    expect(isNextBlocked({ contacts: 0 }, 'S15')).toBe(true);
    expect(isNextBlocked({ contacts: 1 }, 'S15')).toBe(false);
    expect(isNextBlocked({ callPrepOpened: false }, 'S16')).toBe(true);
    expect(isNextBlocked({ callPrepOpened: true }, 'S16')).toBe(false);
    expect(contactsDone({ contacts: 2 })).toBe(true);
    expect(callPrepDone({ callPrepOpened: true })).toBe(true);
    expect(callLogsDone({ callLogs: 0 })).toBe(false);
    expect(callLogsDone({ callLogs: 1 })).toBe(true);
  });
  it('progress: S17에서 100%(대출 없음·대출 함께 보기 모두)', () => {
    expect(progress({ loanChoice: 'none' }, 'S17')).toBe(1);
    expect(progress({ loanChoice: 'use', loanTypes: [] }, 'S17')).toBe(1);
    expect(progress({ loanChoice: 'none' }, 'S16')).toBeLessThan(1);
  });
});
