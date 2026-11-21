// P36 B-1 미래 사업 파일 형식·검사(가상 사업 tests/fixtures/future/)
import { describe, expect, it } from 'vitest';
import { validateFuture } from '../scripts/future/validate';
import { fixtureInput } from './helpers/futureFixture';

const S = 'fixture-sample.yaml';
const D = 'fixture-dongs.yaml';
const run = (file: string, f: (t: string) => string) => validateFuture(fixtureInput({ edit: { [file]: f } }));
const errs = (file: string, f: (t: string) => string) => run(file, f).errors.join('\n');

describe('P36 미래 사업 형식', () => {
  it('가상 사업 두 개가 통과한다(A·B)', () => {
    const r = validateFuture(fixtureInput());
    expect(r.errors).toEqual([]);
    expect(r.ready.map((x) => x.id).sort()).toEqual(['fixture-dongs', 'fixture-sample']);
    expect(r.pending).toEqual([]);
    expect(r.warnings.some((w) => w.includes('fixture-sample.yaml: 검토 전'))).toBe(true);
  });

  it('숫자에 출처가 없으면 실패', () => {
    expect(errs(S, (t) => t.replace('max_floors: { value: 35, source: s1, page: 4 }', 'max_floors: { value: 35, page: 4 }'))).toMatch(/출처\(source\)가 없어요/);
  });
  it('숫자에 쪽 번호가 없으면 실패', () => {
    expect(errs(S, (t) => t.replace('households: { value: 1200, source: s1, page: 5 }', 'households: { value: 1200, source: s1 }'))).toMatch(/원문 쪽\(page\)이 없어요/);
  });
  it('sources에 없는 출처면 실패', () => {
    expect(errs(S, (t) => t.replace('area_m2: { value: 9800, source: s1', 'area_m2: { value: 9800, source: s9'))).toMatch(/envelope\.area_m2의 출처 s9가 sources에 없어요/);
  });
  it('등록함에 없는 gosi_ref면 실패', () => {
    expect(errs(S, (t) => t.replace('gosi_ref: fixture-g-001', 'gosi_ref: fixture-g-999'))).toMatch(/gosi_ref fixture-g-999가 등록함/);
  });
  it('gosi 출처에 gosi_ref가 없으면 실패', () => {
    expect(errs(S, (t) => t.replace('    gosi_ref: fixture-g-001\n', ''))).toMatch(/gosi_ref가 없어요/);
  });
  it('review가 없으면 실패', () => {
    expect(errs(S, (t) => t.replace(/review: .*\n/, ''))).toMatch(/review\(검토 상태\)가 없어요/);
  });
  it('검토 끝인데 by가 없으면 실패', () => {
    expect(errs(D, (t) => t.replace('review: { status: 검토 끝, by: 시험', 'review: { status: 검토 끝, by: null'))).toMatch(/검토 끝인데 by·on이 비었어요/);
  });
  it('상태가 목록 밖이면 실패', () => {
    expect(errs(S, (t) => t.replace('status: 검토 전', 'status: 확인함'))).toMatch(/review\.status/);
  });
  it('B인데 buildings가 비면 실패', () => {
    expect(errs(D, (t) => t.replace(/buildings:\n[\s\S]*?demolish/, 'buildings: []\ndemolish'))).toMatch(/근거 수준 B인데 동 배치/);
  });
  it('근거 수준 C는 실패(이번 범위 밖)', () => {
    expect(errs(S, (t) => t.replace('precision: A', 'precision: C'))).toMatch(/근거 수준 C/);
  });
  it('단계가 목록 밖이면 실패, 다른 이름은 통과', () => {
    expect(errs(S, (t) => t.replace('stage: 정비계획 결정', 'stage: 분양 완료'))).toMatch(/단계 '분양 완료'가 재건축 단계 목록/);
    expect(errs(S, (t) => t.replace('stage: 정비계획 결정', 'stage: 재건축진단'))).toBe('');
    expect(errs(S, (t) => t.replace('stage: 정비계획 결정', 'stage: 정비구역 지정'))).toBe('');
  });
  it('id와 파일 이름이 다르면 실패', () => {
    expect(errs(S, (t) => t.replace('id: fixture-sample', 'id: fixture-other'))).toMatch(/id\(fixture-other\)와 파일 이름이 달라요/);
  });
  it('id가 겹치면 실패', () => {
    const r = validateFuture({ ...fixtureInput(), projects: [...fixtureInput().projects, { file: S, text: fixtureInput().projects[1]!.text }] });
    expect(r.errors.join('\n')).toMatch(/id fixture-sample가 겹쳐요/);
  });
  it('A인데 최고 층수가 없으면 실패가 아니라 자료 대기', () => {
    const r = run(S, (t) => t.replace('max_floors: { value: 35, source: s1, page: 4 }', 'max_floors: null'));
    expect(r.errors).toEqual([]);
    expect(r.pending).toEqual([{ id: 'fixture-sample', missing: ['최고 층수(envelope.max_floors)'] }]);
    expect(r.ready.map((x) => x.id)).toEqual(['fixture-dongs']);
  });
  it('A인데 구역 도형 파일 이름이 없으면 자료 대기', () => {
    const r = run(S, (t) => t.replace('file: geometry/fixture-sample.geojson', 'file: null'));
    expect(r.errors).toEqual([]);
    expect(r.pending[0]!.missing).toEqual(['구역 도형(geometry.file)']);
  });
  it('철거 id: 건물 파일이 없으면 경고만, 있으면 없는 id는 실패', () => {
    const edit = { [S]: (t: string) => t.replace('demolish: []', 'demolish: [b123]') };
    expect(validateFuture(fixtureInput({ edit })).warnings.join('\n')).toMatch(/건물 id를 확인하지 못했어요/);
    expect(validateFuture(fixtureInput({ edit, buildingIds: new Set(['b999']) })).errors.join('\n')).toMatch(/건물 b123가 건물 파일에 없어요/);
    expect(validateFuture(fixtureInput({ edit, buildingIds: new Set(['b123']) })).errors).toEqual([]);
  });
  it('출처가 3년 넘게 지나면 경고', () => {
    const r = validateFuture(fixtureInput({ today: '2030-01-01' }));
    expect(r.warnings.join('\n')).toMatch(/3년 넘게 지났어요/);
  });
  it('사업 파일이 0개면 빈 결과로 통과', () => {
    const r = validateFuture({ ...fixtureInput(), projects: [], inboxText: null, renderingsText: null });
    expect(r).toMatchObject({ errors: [], ready: [], pending: [] });
  });
});
