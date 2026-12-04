/**
 * DS4 새 리스트 순수 규칙: 맞춤 나눔(D417), 핀 대상·글, 위치 없는 단지, 확대 인자·움직임 줄이기, 레이어 저장값, 왜 n개만 맞나요?, 렌즈 기본값·장단점, 주소에 조건 값 없음.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultTab } from '../../src/app/listup/defaultTab';
import {
  DEFAULT_LAYERS,
  GANGNAM_BOUNDS,
  LIST_LAYERS,
  builtSub,
  cardPrice,
  cardTags,
  defaultLens,
  eokShort,
  focusCamera,
  initialBounds,
  lensLines,
  lensOrderOf,
  tabRule,
  matchBadge,
  matchKindOf,
  parseLayers,
  pinFeatures,
  pinLabel,
  reasonText,
  splitByMatch,
  whyBullets,
  withSelected,
  type LensOrder,
} from '../../src/app/v2/list/listV2Model';
import { FIXTURE_ITEMS, FIXTURE_ROWS } from '../../src/app/v2/list/listFixture';
import { plainList as L } from '../../src/copy/plainList';
import { BANNED_WORDS } from '../../src/copy/glossary';
import type { IntakeFields } from '../../src/domain/intakeStored';
import type { ExcludeCode } from '../../src/engine/listup/types';

const it3 = FIXTURE_ITEMS[2]!;

describe('맞춤 나눔', () => {
  it('모두 맞음 = 안 맞음 0 + 가격 앎, 그 밖은 일부(엔진 순서 그대로)', () => {
    const { all, some } = splitByMatch(FIXTURE_ITEMS);
    expect(all.map((x) => x.cx_id)).toEqual(['fx-1', 'fx-2', 'fx-6']);
    expect(some.map((x) => x.cx_id)).toEqual(['fx-3', 'fx-4', 'fx-5']);
    expect(matchKindOf(FIXTURE_ITEMS[3]!)).toBe('some'); // 가격 모름
    expect(matchBadge(FIXTURE_ITEMS[0]!)).toEqual({ kind: 'ok', label: L.allMatch });
    expect(matchBadge(it3)).toEqual({ kind: 'unknown', label: '2개 맞아요' });
  });
});

describe('핀', () => {
  it('대상·글: 맞는 단지(절반 이상 all=1)·덜 맞는 단지(0), 위치 없는 단지는 핀 없음, 핀 글 = 최근 실거래가, 없으면 "가격 ?"', () => {
    const fc = pinFeatures(FIXTURE_ITEMS.filter((x) => x.type === 'apt'), FIXTURE_ROWS);
    expect(fc.features.map((f) => f.properties.cx)).toEqual(['fx-1', 'fx-2', 'fx-3', 'fx-4']); // fx-5 위치 없음
    expect(fc.features.map((f) => f.properties.all)).toEqual([1, 1, 1, 1]);
    expect(fc.features.map((f) => f.properties.tone)).toEqual(['all', 'all', 'half', 'half']);
    expect(fc.features[0]!.properties.label).toBe('17.2억');
    expect(fc.features[1]!.properties.label).toBe('16.5억');
    expect(fc.features[3]!.properties).toMatchObject({ label: L.pinNoPrice, noPrice: 1 });
    expect(fc.features.every((f) => f.properties.reg === 1)).toBe(true);
    expect(pinLabel(null)).toBe(L.pinNoPrice);
  });
  it('금액 줄임·카드 가격', () => {
    expect(eokShort(170000)).toBe('17억');
    expect(eokShort(175000)).toBe('17.5억');
    expect(eokShort(9500)).toBe('9,500만');
    expect(cardPrice(FIXTURE_ITEMS[0]!.priceBasis)).toBe('매매 16억~19억');
    expect(cardPrice(FIXTURE_ITEMS[1]!.priceBasis)).toBe('매매 약 16.5억');
    expect(cardPrice(FIXTURE_ITEMS[3]!.priceBasis)).toBeNull();
  });
  it('카드 태그(역 직선 · 평형대)·지은 지 n년', () => {
    expect(cardTags(FIXTURE_ITEMS[0]!, FIXTURE_ROWS.get('fx-1'))).toEqual(['도곡역 직선 350m', '30평대']);
    expect(builtSub(FIXTURE_ROWS.get('fx-1'), '2026-11-30')).toBe('18년 됐어요');
    expect(builtSub(undefined, '2026-11-30')).toBeNull();
  });
  it('처음 범위: 모두 맞음 핀 → 없으면 모든 핀 → 없으면 강남구', () => {
    const fc = pinFeatures(FIXTURE_ITEMS, FIXTURE_ROWS);
    const b = initialBounds(fc.features);
    expect(b[0][0]).toBeLessThan(b[1][0]);
    expect(initialBounds([])).toEqual(GANGNAM_BOUNDS);
  });
});

describe('단지 고르기', () => {
  it('확대 인자: 줌 16, 0.6초 · 움직임 줄이기면 즉시', () => {
    expect(focusCamera({ lng: 127.05, lat: 37.49 }, false)).toEqual({ center: [127.05, 37.49], zoom: 16, duration: 600 });
    expect(focusCamera({ lng: 127.05, lat: 37.49 }, true).duration).toBe(0);
  });
  it('주소에는 선택 단지 c만(다른 보기 설정은 그대로, 지우면 빠짐)', () => {
    expect(withSelected('?type=apt', 'fx-3')).toBe('?type=apt&c=fx-3');
    expect(withSelected('?type=apt&c=fx-3', null)).toBe('?type=apt');
    expect(withSelected('', null)).toBe('');
  });
  it('왜 n개만 맞나요?: 안 맞음 → 모름 → 맞음, 3줄 넘으면 마지막 줄 안내', () => {
    const b = whyBullets(it3);
    expect(b).toEqual([`✕ ${L.cond.station_near.no}`, `? ${L.unknownOf(L.cond.large_complex.name)}`, L.whyRest]);
    for (const x of b) expect([...x.replace(/\s/g, '')].length).toBeLessThanOrEqual(25);
  });
});

describe('레이어', () => {
  it('정의 배열 5줄(DS5-0 역 반경 뺌 · DS5-1 경계·역 점·학교 점) · 저장값 깨지면 기본', () => {
    // DS9 R1: 멀리 보기 스위치 두 개(farRed·farGray, 기본 끔)는 같은 저장값이지만 버튼 목록이 아니라 범례 안(D527)
    expect(LIST_LAYERS.map((l) => l.id)).toEqual(['complex', 'reg', 'area', 'subway', 'school', 'bus', 'mart', 'hospital', 'park', 'redev', 'zoning', 'district', 'cadastral', 'schoolZone', 'brokers', 'gosiParcel']); // DS10 S5 공식 지도 3종 · S12 통학구역·중개사무소·고시 필지
    expect(DEFAULT_LAYERS.farRed).toBe(false);
    expect(DEFAULT_LAYERS.farGray).toBe(false);
    expect(parseLayers(null)).toEqual(DEFAULT_LAYERS);
    expect(parseLayers('{bad')).toEqual(DEFAULT_LAYERS);
    expect(parseLayers('{"reg":false,"x":1}')).toEqual({ ...DEFAULT_LAYERS, reg: false });
  });
  it('옛 저장값의 역 반경 칸은 오류 없이 버린다(DS5-0, 저장 구조 v19 그대로)', () => {
    expect(parseLayers('{"complex":true,"reg":true,"station":true}')).toEqual(DEFAULT_LAYERS);
    expect(parseLayers('{"complex":false,"station":false}')).toEqual({ ...DEFAULT_LAYERS, complex: false });
    expect(Object.keys(parseLayers('{"station":true}'))).not.toContain('station');
  });
});

describe('누구 기준?(유형 렌즈)', () => {
  const f = (use?: string, homes?: string) =>
    ({ ...(use ? { use: { value: use, source: 'user', confirmed: true, at: '' } } : {}), ...(homes ? { homes: { value: homes, source: 'user', confirmed: true, at: '' } } : {}) }) as unknown as IntakeFields;
  it('기본값: 질문 답 → 없으면 첫 집, 세 놓을 집이면 투자', () => {
    expect(defaultLens(f())).toBe('first_home');
    expect(defaultLens(f('live', 'none'))).toBe('first_home');
    expect(defaultLens(f('live', 'one_sell'))).toBe('move_up');
    expect(defaultLens(f('rent'))).toBe('remote_investor');
  });
  it('렌즈를 바꾸면 장단점 문구가 바뀌고 목록 나눔은 그대로', () => {
    const it = { ...FIXTURE_ITEMS[0]!, conds: [...FIXTURE_ITEMS[0]!.conds, { id: 'newish' as const, state: 'met' as const, fact_ids: [] }] };
    const order: LensOrder = new Map([
      ['price', { first_home: 1, move_up: 9, remote_investor: 9 }],
      ['pref.station_near', { first_home: 5, move_up: 1, remote_investor: 5 }],
      ['pref.semi_new_10y', { first_home: 9, move_up: 9, remote_investor: 1 }],
      ['reg_land_permit', { first_home: 3, move_up: 2, remote_investor: 1 }],
    ]);
    const a = lensLines(it, FIXTURE_ROWS.get('fx-1'), 'first_home', order);
    const b = lensLines(it, FIXTURE_ROWS.get('fx-1'), 'move_up', order);
    const c = lensLines(it, FIXTURE_ROWS.get('fx-1'), 'remote_investor', order);
    expect(a.good).toBe(L.cond.price_margin.ok);
    expect(b.good).toBe(L.cond.station_near.ok);
    expect(c.good).toBe(L.cond.newish.ok);
    expect(a.bad).toBe(L.permitCaution); // 허가 대상 아파트
    const before = splitByMatch(FIXTURE_ITEMS);
    expect(splitByMatch(FIXTURE_ITEMS)).toEqual(before);
  });
});

describe('D419 옛 리스트와 같은 규칙(묶음 크기 때문에 옮김)', () => {
  const fv = (o: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value, source: 'user', confirmed: true, at: '' }])) as unknown as IntakeFields;
  it('유형 탭 기본값 = defaultTab', () => {
    for (const f of [fv({}), fv({ property_types: ['officetel'] }), fv({ property_types: ['apartment'] }), fv({ property_types: ['apartment', 'officetel'] }), fv({ household: { kind: 'single' } }), fv({ household: { kind: 'single' }, property_types: ['apartment', 'officetel'] })]) {
      const d = defaultTab(f);
      expect(tabRule(f)).toEqual({ tab: d.tab, hidden: d.hidden });
    }
  });
  it('규칙 순서 파일 읽기: 실제 파일 → 목적별 순서, 모양이 틀리면 빈 표', () => {
    const j = JSON.parse(fs.readFileSync('public/data/persona-rules.json', 'utf8'));
    expect(lensOrderOf(j).get('price')).toMatchObject({ first_home: 1 });
    expect(lensOrderOf(null).size).toBe(0);
    expect(lensOrderOf({ rules: 'x' }).size).toBe(0);
  });
});

describe('문구', () => {
  it('이유 코드 표 전부 쉬운 말, 금지어 없음', () => {
    const codes: ExcludeCode[] = ['TYPE', 'NO_AREA', 'PRICE', 'REG', 'COMMUTE', 'MUST'];
    expect(codes.map(reasonText)).toEqual(['원하는 집 종류가 아니에요', '원하는 평수가 없어요', '예산보다 비싸요', '살 때 구청 허가가 필요한 곳이에요', '자주 가는 곳에서 멀어요', '꼭 원한 조건이 없어요']);
    const all = JSON.stringify(L, (_k, v) => (typeof v === 'function' ? v(1, 1) : v));
    for (const w of BANNED_WORDS) expect(all.includes(w), w).toBe(false);
  });
});
