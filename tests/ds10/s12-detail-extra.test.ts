/**
 * DS10 S12 상세 아래쪽 더한 것 — 공시 가격 박스(D545) · 학원 구성(D546) · 같은 자리 이전 단지 기록(D550) · 고시 쉽게 말하면(D551) 순수 규칙.
 */
// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { infoBoxes } from '../../src/app/v2/list/infoBoxes';
import { academyRows, landHistoryRows } from '../../src/app/v2/list/DetailExtraBody';
import { gosiPlainOf } from '../../src/app/v2/list/gosiCard';
import { boxOf } from '../../src/app/v2/list/Disclosure';
import type { ComplexFactsFile } from '../../src/engine/facts/types';

const ROOT = path.resolve(__dirname, '../..');
const facts = (id: string): ComplexFactsFile => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/complex-facts', `${id}.json`), 'utf8'));
const BANNED = ['추천', '점수', '순위', '도보', '걸어서', '호재', '수혜', '기대', '오를', '상승'];

describe('공시 가격 박스(D545)', () => {
  it('은마: 공시가격(호 수 많은 평형대 가운데값) · 공시지가(㎡당·해) · 관리비 자료 없음 · 다른 평형대는 자세히', () => {
    const b = infoBoxes({ facts: facts('kapt-A13583507'), built: null, households: null, commuteMin: null }).find((x) => x.key === 'official')!;
    expect(b.title).toBe('나라가 정한 가격');
    const v = Object.fromEntries(b.lines.map((l) => [l.key, l.value]));
    expect(v.pub).toBe('약 23억 6천(20평대)');
    expect(v.land).toBe('㎡당 2,442만 원(2026년)');
    expect(v.fee).toBe('자료를 아직 받지 못했어요');
    expect(b.more?.map((l) => l.value)).toEqual(['약 27억(30평대)']);
    expect(b.source).toContain('2026년 1월 기준');
    for (const w of BANNED) expect(JSON.stringify(b), w).not.toContain(w);
  });
  it('공시가격·공시지가가 모두 없으면 박스 없음', () => {
    const f = { data_as_of: {}, facts: [] } as unknown as ComplexFactsFile;
    expect(infoBoxes({ facts: f, built: null, households: null, commuteMin: null }).find((x) => x.key === 'official')).toBeUndefined();
  });
});

describe('공시지가 흐름 · 학원 구성', () => {
  it('연도별 줄: 새 해가 위, 바로 앞 해가 있을 때만 전년 대비 %', () => {
    const r = landHistoryRows([
      { year: 2020, price_per_m2: 100 },
      { year: 2022, price_per_m2: 110 },
      { year: 2023, price_per_m2: 121 },
    ]);
    expect(r.map((x) => [x.year, x.pct])).toEqual([
      [2023, 10],
      [2022, null],
      [2020, null],
    ]);
    expect(landHistoryRows(Array.from({ length: 15 }, (_, i) => ({ year: 2000 + i, price_per_m2: 1 }))).length).toBe(10);
  });
  it('학원: 많은 순, 빼고 세기면 독서실·직업기술만 합계에서 빠짐(보기만)', () => {
    const f = { '입시.검정 및 보습': 10, 독서실: 3, 직업기술: 2, 국제화: 5 };
    expect(academyRows(f, false).total).toBe(20);
    const ex = academyRows(f, true);
    expect(ex.total).toBe(15);
    expect(ex.rows.filter((r) => r.out).map((r) => r.name).sort()).toEqual(['독서실', '직업기술']);
    expect(ex.rows[0]!.name).toBe('입시.검정 및 보습');
  });
});

describe('같은 자리 이전 단지 기록(D550) · 쉽게 말하면(D551) · 섹션 맨 위로(D549)', () => {
  it('build:points 결과 파일: 레벤투스(삼호 1984) 하나, 숫자 없는 문구', () => {
    const p = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/complex-previous.json'), 'utf8'));
    expect(Object.values(p.complexes)).toEqual([{ name: '삼호', year: 1984 }]);
  });
  it('고시 쉽게 말하면: 그 문서의 1~2줄 + 검토 상태, 없는 문서는 null', () => {
    const docs = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/gosi-plain.json'), 'utf8'));
    const d1 = gosiPlainOf(docs, 'D1')!;
    expect(d1.lines.length).toBeGreaterThan(0);
    expect(d1.lines.length).toBeLessThanOrEqual(2);
    expect(d1.reviewed).toBe(true);
    expect(gosiPlainOf(docs, 'ZZ')).toBeNull();
    expect(gosiPlainOf(null, 'D1')).toBeNull();
  });
  it('펼친 단추의 박스 = 가장 가까운 정보 박스(없으면 null)', () => {
    document.body.innerHTML = '<section data-testid="v2d-box-edu"><div><button id="b"></button></div></section><button id="c"></button>';
    expect(boxOf(document.getElementById('b'))?.getAttribute('data-testid')).toBe('v2d-box-edu');
    expect(boxOf(document.getElementById('c'))).toBeNull();
  });
});
