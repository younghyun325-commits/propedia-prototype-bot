// P36 C-2 후보 패턴 표(필드별 맞는 예·틀린 예), 갈라진 숫자 붙이기, 후보 하나면 채움·여럿이면 비움·사람 값 유지
import { describe, expect, it } from 'vitest';
import YAML from 'yaml';
import { EXTRACT_PATTERNS, decide, findCandidates } from '../scripts/future/extract-rules';
import { fillProjectYaml, setInboxSha } from '../scripts/future/fill';
import { joinLine, linesOf, pageTextOf, type Fragment } from '../scripts/future/pdfText';
import { fixtureText } from './helpers/futureFixture';

const vals = (field: string, line: string) => findCandidates(1, [line]).filter((c) => c.field === field).map((c) => c.value);

describe('P36 추출 패턴 — 맞는 예', () => {
  it.each([
    ['max_floors', '최고 35층 이하로 계획', 35],
    ['max_floors', '건축물 35층 이하', 35],
    ['max_floors', '지상 35층, 지하 3층', 35],
    ['max_floors', '층수 : 35층', 35],
    ['height_m', '높이 120m 이하', 120],
    ['height_m', '최고높이 120m', 120],
    ['far_percent', '용적률 300% 이하', 300],
    ['far_percent', '용적률 : 299.98%', 299.98],
    ['bcr_percent', '건폐율 50% 이하', 50],
    ['households', '공동주택 1,234세대', 1234],
    ['households', '세대수 : 1,234', 1234],
    ['area_m2', '구역면적 50,000㎡', 50000],
    ['area_m2', '면적 50,000m²', 50000],
    ['area_m2', '합계 50,000.0㎡', 50000],
  ])('%s ← "%s"', (field, line, v) => {
    expect(vals(field, line)).toContain(v);
  });
});

describe('P36 추출 패턴 — 틀린 예', () => {
  it.each([
    ['max_floors', '지하 3층 이하 주차장'],
    ['max_floors', '2026년 고시'],
    ['height_m', '면적 120m² 이하'],
    ['far_percent', '건폐율 50% 이하'],
    ['bcr_percent', '용적률 300% 이하'],
    ['households', '세대수 산정 기준'],
    ['area_m2', '면적 35층'],
    ['area_m2', '높이 120m'],
  ])('%s ✕ "%s"', (field, line) => {
    expect(vals(field, line)).toEqual([]);
  });
  it('값이 말이 되는 범위 밖이면 넣지 않는다(층수 500층, 건폐율 300%)', () => {
    expect(vals('max_floors', '최고 500층')).toEqual([]);
    expect(vals('bcr_percent', '건폐율 300%')).toEqual([]);
  });
});

describe('P36 추출 패턴 — 종류·문맥·패턴 id', () => {
  it('기준·허용·상한 용적률은 종류를 함께 적는다', () => {
    const c = findCandidates(3, ['기준용적률 210%, 허용용적률 230%, 상한용적률 300%']).filter((x) => x.field === 'far_percent');
    expect(c.map((x) => [x.value, x.kind])).toEqual([
      [210, '기준'],
      [230, '허용'],
      [300, '상한'],
    ]);
    expect(decide(c)).toBeNull(); // 사람이 고른다
  });
  it('후보마다 쪽·앞뒤 60자 이내 문맥·패턴 id', () => {
    const long = `${'가'.repeat(80)} 구역면적 50,000㎡ ${'나'.repeat(80)}`;
    const [c] = findCandidates(7, [long]).filter((x) => x.field === 'area_m2');
    expect(c).toMatchObject({ page: 7, pattern: 'am-label', priority: 1, value: 50000 });
    expect(c!.context.length - '구역면적 50,000㎡'.length).toBeLessThanOrEqual(62);
    for (const p of EXTRACT_PATTERNS) expect(p.id).toMatch(/^[a-z]+-[a-z]+$/);
  });
  it('이름표 있는 후보가 있으면 넓은 표현은 같은 값일 때 뺀다', () => {
    const c = findCandidates(1, ['구역면적 50,000㎡']).filter((x) => x.field === 'area_m2');
    expect(c.map((x) => x.pattern)).toEqual(['am-label']);
  });
  it('전각 숫자도 읽는다', () => {
    expect(vals('max_floors', '최고 ３５층')).toEqual([35]);
  });
});

describe('P36 갈라진 숫자 붙이기', () => {
  const f = (str: string, x: number, width: number, y = 700, size = 10): Fragment => ({ str, x, y, width, size });
  it("'3' '5' '층' 조각을 '35층'으로", () => {
    expect(joinLine([f('최고', 0, 20), f('3', 24, 5), f('5', 30, 5), f('층', 36, 10), f('이하', 50, 20)])).toBe('최고 35층 이하');
  });
  it('한 조각 안 "3 5층"도 단위 앞이면 붙이고, 단위가 없으면 그대로', () => {
    expect(joinLine([f('최고 3 5층 이하', 0, 60)])).toBe('최고 35층 이하');
    expect(joinLine([f('1 2 3 4세대', 0, 60)])).toBe('1234세대');
    expect(joinLine([f('제1호 2 단지', 0, 60)])).toBe('제1호 2 단지');
  });
  it('틈이 넓으면 띄어 쓴다', () => {
    expect(joinLine([f('용적률', 0, 30), f('300%', 60, 25)])).toBe('용적률 300%');
  });
  it('y가 같으면 한 줄, 위에서 아래로', () => {
    expect(linesOf([f('둘째', 0, 20, 100), f('첫째', 0, 20, 200), f('줄', 25, 10, 200.3)])).toEqual(['첫째 줄', '둘째']);
  });
  it('글자가 거의 없는 쪽은 스캔본으로 표시(OCR 안 함)', () => {
    expect(pageTextOf(4, [f('12', 0, 10)])).toEqual({ page: 4, lines: [], chars: 2, scanned: true });
  });
});

describe('P36 사업 파일 채우기(D34·D31)', () => {
  const base = fixtureText('fixture-sample.yaml')
    .replace('max_floors: { value: 35, source: s1, page: 4 }', 'max_floors: null')
    .replace('bcr_percent: null', 'bcr_percent: null');
  const cands = [
    ...findCandidates(4, ['최고 35층 이하']),
    ...findCandidates(5, ['건폐율 50% 이하']),
    ...findCandidates(6, ['높이 100m', '높이 110m']),
    ...findCandidates(3, ['구역면적 9,700㎡']),
  ];
  it('후보 하나면 채우고(출처 = gosi_ref가 이 고시인 출처), 여럿이면 비우고, 사람 값은 그대로', () => {
    const r = fillProjectYaml(base, 'fixture-g-001', cands);
    expect(r.fields).toMatchObject({ max_floors: 'filled', bcr_percent: 'filled', height_m: 'multiple', area_m2: 'kept_human', households: 'kept_human' });
    const y = YAML.parse(r.text) as { envelope: Record<string, unknown>; review: { status: string } };
    expect(y.envelope.max_floors).toEqual({ value: 35, source: 's1', page: 4 });
    expect(y.envelope.bcr_percent).toEqual({ value: 50, source: 's1', page: 5 });
    expect(y.envelope.height_m).toBeNull();
    expect(y.envelope.area_m2).toEqual({ value: 9800, source: 's1', page: 3 }); // 사람이 적은 값 유지
    expect(y.review.status).toBe('검토 전');
    expect(r.text).toContain('# P36 테스트 전용 가상 사업'); // 주석 유지
  });
  it('검토 끝인 사업은 채우지 않는다(검토 상태를 되돌리지 않음)', () => {
    const t = base.replace('review: { status: 검토 전, by: null, on: null }', 'review: { status: 검토 끝, by: 시험, on: 2026-02-01 }');
    const r = fillProjectYaml(t, 'fixture-g-001', cands);
    expect(r.changed).toBe(false);
    expect(r.fields.max_floors).toBe('reviewed');
  });
  it('이 고시를 가리키는 출처가 없으면 채우지 않는다', () => {
    expect(fillProjectYaml(base, 'fixture-g-777', cands).fields.max_floors).toBe('no_source');
  });
});

describe('P36 등록함 해시', () => {
  const inbox = fixtureText('gosi-inbox.yaml');
  const A = 'a'.repeat(64);
  const B = 'b'.repeat(64);
  it('처음이면 적고(주석 유지), 같으면 그대로', () => {
    const r = setInboxSha(inbox, 'fixture-g-001', A);
    expect(r.changed).toBe(true);
    expect(r.text).toContain(`pdf_sha256: ${A}`);
    expect(r.text).toContain('# P36 테스트 전용');
    expect(setInboxSha(r.text, 'fixture-g-001', A).changed).toBe(false);
  });
  it('이미 있는데 다르면 멈춘다(원본이 바뀜)', () => {
    const r = setInboxSha(inbox, 'fixture-g-001', A);
    expect(() => setInboxSha(r.text, 'fixture-g-001', B)).toThrow(/PDF 해시가 등록함 값과 달라요/);
  });
});
