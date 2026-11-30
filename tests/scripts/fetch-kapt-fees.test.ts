// A03b F-7 관리비 수집 — 픽스처 응답만(네트워크 없음)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { feeEmpty, feeTargets, feeTasks, findLatestYm, FEE_RAW } from '../../scripts/complexes/fetch-kapt-fees';
import { FEE_OPS, planMonths, ymMinus } from '../../scripts/complexes/kaptFeeOps';
import { buildKaptFees, feeAreaOf, feeAmountOf } from '../../scripts/complexes/build-kapt-fees';
import { classifyDataGoKr, readProgress, runJob, type MiniFetch } from '../../scripts/lib/fetchKit';
import type { ComplexMasterFile } from '../../src/data/complexMaster';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});
const tmp = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kaptfees-'));
  dirs.push(d);
  return d;
};

const OK = '{"response":{"header":{"resultCode":"00","resultMsg":"NORMAL SERVICE."},"body":{"item":{"kaptCode":"A1","lbrCost":"1234"}}}}';
const EMPTY = '{"response":{"header":{"resultCode":"00","resultMsg":"NORMAL SERVICE."},"body":{"item":null}}}';
const ERR = (c: string) => `{"OpenAPI_ServiceResponse":{"cmmMsgHeader":{"errMsg":"E","returnAuthMsg":"X","returnReasonCode":"${c}"}}}`;
const fake = (bodies: Array<{ status?: number; body: string }>): { f: MiniFetch; calls: string[] } => {
  const calls: string[] = [];
  let i = 0;
  return {
    calls,
    f: async (u) => {
      calls.push(u);
      const b = bodies[Math.min(i++, bodies.length - 1)]!;
      return { status: b.status ?? 200, text: async () => b.body };
    },
  };
};
const master = {
  complexes: [
    { cx_id: 'kapt:A2', type: 'apt', kapt_code: 'A2', name: '나단지', households: 300 },
    { cx_id: 'kapt:A1', type: 'apt', kapt_code: 'A1', name: '가단지', households: 4000 },
    { cx_id: 'aptseq:1', type: 'apt', kapt_code: null, name: '실거래', households: null },
    { cx_id: 'OF-1', type: 'officetel', kapt_code: null, name: '오피', households: null },
  ],
} as unknown as ComplexMasterFile;

describe('fetch:kapt-fees', () => {
  it('대상: K-apt 아파트만, 세대수 많은 순', () => {
    expect(feeTargets(master, null).map((t) => t.kapt_code)).toEqual(['A1', 'A2']);
    expect(feeTargets(master, ['A2']).map((t) => t.kapt_code)).toEqual(['A2']);
  });
  it('오퍼레이션 표: 31개(공용 17·개별 10·장기수선 4), 경로 확인 26', () => {
    expect(FEE_OPS).toHaveLength(31);
    expect(FEE_OPS.filter((o) => o.path)).toHaveLength(26);
    expect(new Set(FEE_OPS.map((o) => `${o.service}:${o.code}`)).size).toBe(31);
  });
  it('호출 수 계획: 5만 건 넘으면 최근 3개월', () => {
    expect(planMonths(227, 31, null)).toEqual({ months: 3, planned: 21111, reduced: true });
    expect(planMonths(227, 3, null)).toEqual({ months: 12, planned: 8172, reduced: false });
    expect(planMonths(227, 31, 12).months).toBe(12);
    expect(ymMinus('202601', 1)).toBe('202512');
  });
  it('일: 최근 월부터, 저장 경로 <서비스>/<단지>/<월>/<항목>.json, 키는 URL 인코딩', () => {
    const t = feeTasks('/r', 'common', feeTargets(master, null), '202610', 2, 'a+b/c');
    expect(t).toHaveLength(2 * 2 * 16);
    expect(t[0]!.key).toBe('A1:202610:labor');
    expect(t[16 * 2]!.key).toBe('A1:202609:labor');
    expect(t[0]!.url).toContain('serviceKey=a%2Bb%2Fc');
    expect(t[0]!.url).toContain('AptCmnuseManageCostServiceV3/getHsmpLaborCostInfoV3?');
  });
  it('픽스처: 정상·빈 응답 저장, 잠깐 실패(05) 다시, 하루 한도(22) 멈춤·체크포인트', async () => {
    const root = tmp();
    const tasks = feeTasks(root, 'individual', feeTargets(master, ['A1']), '202610', 1, 'K');
    const ff = fake([{ body: OK }, { body: EMPTY }, { body: ERR('05') }, { body: OK }, { body: ERR('22') }]);
    const dir = path.join(FEE_RAW(root), 'individual');
    const r = await runJob({ job: 'kapt-fees-individual', dir, tasks, args: { maxCalls: 100, dryRun: false, fresh: false, rate: 10 }, classify: (s, b) => classifyDataGoKr(s, b, feeEmpty), authHint: 'h', secrets: ['K'], fetchImpl: ff.f, sleepImpl: async () => {}, print: () => {} });
    expect(r).toMatchObject({ ok: 2, empty: 1, stoppedReason: 'daily_limit' });
    expect(fs.existsSync(path.join(dir, 'A1', '202610', 'heating.json'))).toBe(true);
    expect(fs.readFileSync(path.join(dir, 'A1', '202610', 'heating.json'), 'utf8')).toBe(OK);
    expect(readProgress(dir)).toMatchObject({ job: 'kapt-fees-individual', stopped_reason: 'daily_limit', empty: ['A1:202610:hot_water'] });
  });
  it('픽스처: 권한 오류(30)는 첫 호출에서 멈춤', async () => {
    const root = tmp();
    const ff = fake([{ status: 403, body: ERR('30') }, { body: OK }]);
    const r = await runJob({ job: 'kapt-fees-common', dir: path.join(FEE_RAW(root), 'common'), tasks: feeTasks(root, 'common', feeTargets(master, null), '202610', 1, 'K'), args: { maxCalls: 100, dryRun: false, fresh: false, rate: 10 }, classify: (s, b) => classifyDataGoKr(s, b, feeEmpty), authHint: 'h', fetchImpl: ff.f, sleepImpl: async () => {}, print: () => {} });
    expect(r.stoppedReason).toBe('auth');
    expect(ff.calls).toHaveLength(1);
    expect(classifyDataGoKr(403, ERR('30')).code).toBe('30');
  });
  it('가장 최근 월 찾기: 빈 달은 건너뛰고, 권한 오류면 멈춤', async () => {
    const a = await findLatestYm('K', '202611', fake([{ body: EMPTY }, { body: OK }]).f);
    expect(a).toMatchObject({ ym: '202609', calls: 2, stop: null });
    const b = await findLatestYm('K', '202611', fake([{ status: 403, body: ERR('30') }]).f);
    expect(b).toMatchObject({ ym: null, calls: 1, stop: 'auth', code: '30' });
  });
  it('응답 읽기: 칸 이름이 정해졌을 때만 금액, 면적은 kaptMarea', () => {
    expect(feeAmountOf(OK, 'lbrCost')).toBe(1234);
    expect(feeAmountOf(EMPTY, 'lbrCost')).toBeNull();
    expect(feeAreaOf({ response: { body: { item: { kaptMarea: 470731.53 } } } })).toBe(470731.53);
    expect(feeAreaOf({ response: { body: { item: { kaptMarea: 0 } } } })).toBeNull();
  });
  it('build:kapt-fees: 원본이 없으면 not_fetched, 칸 이름 확인 전 원본은 읽지 않음(not_parsed)', () => {
    const root = tmp();
    expect(buildKaptFees(root).file.status).toBe('not_fetched');
    const d = path.join(FEE_RAW(root), 'common', 'A1', '202610');
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'labor.json'), OK);
    const r = buildKaptFees(root);
    expect(r.file.status).toBe('not_parsed');
    expect(r.file.complexes).toEqual({});
    expect(r.problems.join()).toContain('응답 칸 이름');
  });
});
