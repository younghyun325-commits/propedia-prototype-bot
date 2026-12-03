/**
 * A03-1 D 단지 마스터: id 중복 없음 · 주소용 id 1:1 · 기존 id 그대로(D282) · id 불변·사라진 단지 retired · 좌표 출처(지오코더 0) ·
 * 이름만 같은 자동 연결 0 · 골드셋 53 모두 보고서에 결과/이유 · 예외 두 파일 어긋남 없음 · gzip 200KB 이하·첫 화면 묶음 밖 · K-apt 상세는 픽스처로만.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { fromUrlId, resolveComplexId, toUrlId } from '../../src/domain/complexId';
import type { ComplexMasterFile, MasterRow } from '../../src/data/complexMaster';
import { applyIdStability, jibunOfPnu } from '../../scripts/complexes/masterCore';
import { mergeOverrides, pnuDecisionOf, readMasterOverrides, readPnuOverrides } from '../../scripts/complexes/overrides';
import { apiErrorOf, parseKaptDetail } from '../../scripts/complexes/kapt';
import { FIRST_SCREEN_FORBIDDEN } from '../../scripts/check-dist';
import { goldResults, reportMarkdown } from '../../scripts/complexes/report';
import { readReportInputs } from '../../scripts/complexes/report-match';
import { MASTER_GZIP_MAX } from '../../scripts/complexes/build-master';

const ROOT = path.resolve(__dirname, '..', '..');
const read = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as T;
const master = read<ComplexMasterFile>('public/data/gangnam/complex-master.json');
const apts = read<{ complexes: { complex_id: string; apt_seqs: string[] }[] }>('public/data/gangnam/complexes.json').complexes;
const offs = read<{ complexes: { officetel_id: string }[] }>('public/data/gangnam/officetels-complexes.json').complexes;
const mcpPoints = read<{ points: Record<string, unknown> }>('public/data/gangnam/complex-points.json');

describe('A03 D282 단지 id', () => {
  it('정식 id 중복 없음 · 주소용 id 1:1(모든 단지) · 주소용 id에 콜론·빗금 없음', () => {
    const ids = master.complexes.map((r) => r.cx_id);
    expect(new Set(ids).size).toBe(ids.length);
    const urls = master.complexes.map((r) => r.url_id);
    expect(new Set(urls).size).toBe(urls.length);
    for (const r of master.complexes) {
      expect(toUrlId(r.cx_id)).toBe(r.url_id);
      expect(fromUrlId(r.url_id)).toBe(r.cx_id);
      expect(r.url_id).not.toMatch(/[:/]/);
    }
  });
  it('예: kapt:A13579 ↔ kapt-A13579, aptseq:11680-1 ↔ aptseq-11680-1, OF-… 그대로, 주소에 정식 id가 와도 받음', () => {
    expect(toUrlId('kapt:A13579')).toBe('kapt-A13579');
    expect(fromUrlId('kapt-A13579')).toBe('kapt:A13579');
    expect(toUrlId('aptseq:11680-1')).toBe('aptseq-11680-1');
    expect(fromUrlId('aptseq-11680-1')).toBe('aptseq:11680-1');
    expect(toUrlId('OF-1168010100-d08011ce')).toBe('OF-1168010100-d08011ce');
    expect(fromUrlId('kapt%3AA13583507')).toBe('kapt:A13583507');
    expect(toUrlId('x:y')).toBeNull();
  });
  it('정식 id = 기존 MCP·저장값이 쓰는 id(아파트 complex_id·오피스텔 officetel_id) — 새로 매기지 않음', () => {
    const now = new Set(master.complexes.filter((r) => !r.retired).map((r) => r.cx_id));
    expect([...now].sort()).toEqual([...apts.map((c) => c.complex_id), ...offs.map((o) => o.officetel_id)].sort());
    // 앱 지도 대표점·MCP get_complex가 같은 id를 쓴다
    for (const id of Object.keys(mcpPoints.points)) expect(now.has(id)).toBe(true);
  });
  it('별칭 표: 옛 id로 들어와도 새 id로 찾아짐(고리는 멈춤)', () => {
    expect(resolveComplexId('a', { a: 'b', b: 'c' })).toBe('c');
    expect(resolveComplexId('a', { a: 'b', b: 'a' })).toBe('a');
    expect(resolveComplexId('kapt:A1', null)).toBe('kapt:A1');
    expect(read<{ aliases: Record<string, string> }>('public/data/gangnam/complex-id-aliases.json').aliases).toEqual({});
  });
});

const row = (id: string, extra: Partial<MasterRow> = {}): MasterRow => ({
  cx_id: id,
  url_id: toUrlId(id)!,
  type: 'apt',
  name: id,
  aliases: [],
  bjd_code: '1168010100',
  dong_name: '역삼동',
  jibun: null,
  pnu_list: [],
  kapt_code: null,
  households: null,
  approved_ym: null,
  approved_date: null,
  approved_year: null,
  dong_count: null,
  parking: null,
  center: null,
  area_types_m2: null,
  trade_keys: { apt_seqs: [], bjd_jibun: [] },
  area_source: null,
  summary: { est: null, station: null, academy_r1km: null, school: null, redevelopment: null, regulation_ids: [], pub_price: false, fee_per_m2: null, fee_ltrf_rate: null, fee_as_of: null, pubprice_year: null, pubprice_median_main: null },
  ...extra,
});
const fileOf = (rows: MasterRow[]): ComplexMasterFile => ({ version: 1, note: '', built_at: '2026-11-30', data_as_of: {}, counts: { apt: rows.length, officetel: 0, retired: 0 }, est_grade_cap: { officetel: 'B' }, complexes: rows });

describe('A03 B-4 id 안정성', () => {
  it('같은 단지가 다른 id로 바뀌면 실패(실거래 키로 알아봄)', () => {
    const prev = fileOf([row('aptseq:11680-9', { trade_keys: { apt_seqs: ['11680-9'], bjd_jibun: [] } })]);
    const next = [row('kapt:A1', { trade_keys: { apt_seqs: ['11680-9'], bjd_jibun: [] } })];
    expect(applyIdStability(prev, next, {}).changed.length).toBe(1);
    // 별칭에 적으면 통과
    expect(applyIdStability(prev, next, { 'aptseq:11680-9': 'kapt:A1' }).changed).toEqual([]);
  });
  it('사라진 단지는 지우지 않고 retired: true로 남긴다', () => {
    const r = applyIdStability(fileOf([row('kapt:A1'), row('kapt:A2')]), [row('kapt:A1')], {});
    expect(r.retired).toEqual(['kapt:A2']);
    expect(r.rows.find((x) => x.cx_id === 'kapt:A2')?.retired).toBe(true);
  });
  it('지금 저장소의 마스터: 사라진 단지 0, 개수 = 아파트 713 + 오피스텔 218(자료 파일과 같음)', () => {
    expect(master.counts).toEqual({ apt: apts.length, officetel: offs.length, retired: 0 });
  });
});

describe('A03 좌표·매칭', () => {
  // DS5-4 D490: 지도 점이 없던 단지는 연속지적도 필지 도형 중심(area_center, complex-points-filled.json)도 받는다 — 지오코더 아님
  it('좌표 출처는 원본 지도 단지 대표점(필지 경계)·GIS 건물 중심점·필지 도형 중심만(지오코더 0)', () => {
    for (const r of master.complexes) if (r.center) expect(['map_origin', 'gis_center', 'area_center']).toContain(r.center.source);
    expect(JSON.stringify(master)).not.toMatch(/geocod|지오코더/i);
  });
  it('이름만 같은 단지를 새로 잇지 않음: 마스터의 실거래 키 = 기존 매칭(complexes.json apt_seqs) 그대로', () => {
    const byId = new Map(apts.map((c) => [c.complex_id, [...c.apt_seqs].sort()]));
    for (const r of master.complexes.filter((x) => x.type === 'apt')) expect(r.trade_keys.apt_seqs).toEqual(byId.get(r.cx_id));
    for (const r of master.complexes.filter((x) => x.type === 'officetel')) expect(r.trade_keys.apt_seqs).toEqual([]);
  });
  it('지번은 대표 PNU에서(일반·산·부번)', () => {
    expect(jibunOfPnu('1168010600103160000')).toBe('316');
    expect(jibunOfPnu('1168010100107950041')).toBe('795-41');
    expect(jibunOfPnu('1168010700200120000')).toBe('산12');
    expect(jibunOfPnu(null)).toBeNull();
  });
  it('골드셋 53개 모두 보고서에 결과 또는 이유(사람 확인 전 표시)', () => {
    const inp = readReportInputs(ROOT);
    const gr = goldResults(inp);
    expect(gr.length).toBe(53);
    for (const g of gr) expect(g.reason.length).toBeGreaterThan(0);
    const md = reportMarkdown(inp);
    for (const g of inp.gold) expect(md).toContain(`| ${g.apt_seq} |`);
    expect(md).toContain('사람 확인 전');
  });
});

describe('A03 B-3 예외 두 파일', () => {
  it('지금 저장소의 두 파일은 서로 어긋나지 않음', () => {
    expect(mergeOverrides(readMasterOverrides(ROOT), readPnuOverrides(ROOT)).conflicts).toEqual([]);
  });
  it('같은 단지 대표 PNU가 다르면 충돌로 잡는다', () => {
    const r = mergeOverrides(
      [{ cx_id: 'aptseq:11680-384', pnu: '1168011000105280000' }],
      [{ kind: 'pnu', complex_id: 'aptseq:11680-384', origin_candidate_pnu: '1168011000105270000', decision: 'use_origin' }],
    );
    expect(r.conflicts.length).toBe(1);
    expect(pnuDecisionOf({ kind: 'pnu', complex_id: 'x', decision: 'keep' })).toBeNull();
    expect(pnuDecisionOf({ kind: 'link', complex_id: 'x', decision: 'apt:1' })).toBeNull();
  });
});

describe('A03 크기·첫 화면', () => {
  it('complex-master.json gzip 200KB 이하', () => {
    const gz = zlib.gzipSync(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/complex-master.json')), { level: 9 }).length;
    expect(gz).toBeLessThanOrEqual(MASTER_GZIP_MAX);
  });
  it('check:dist가 첫 화면 묶음에서 마스터·사실 파일 주소를 막는다', () => {
    expect(FIRST_SCREEN_FORBIDDEN).toEqual(expect.arrayContaining(['complex-master', 'complex-facts/']));
  });
});

describe('A03 B-1 K-apt 상세(픽스처 — 네트워크 0)', () => {
  it('주차 = 지상 + 지하, 숫자 글자도 받음, 둘 중 하나 없으면 합 null', () => {
    const ok = { response: { header: { resultCode: '00' }, body: { item: { kaptdPcnt: '3021', kaptdPcntu: '0' } } } };
    expect(parseKaptDetail(ok)).toEqual({ parking_ground: 3021, parking_underground: 0, parking_total: 3021 });
    expect(parseKaptDetail({ response: { body: { item: { kaptdPcnt: '10' } } } }).parking_total).toBeNull();
    expect(() => parseKaptDetail({ OpenAPI_ServiceResponse: {} })).toThrow();
  });
  it('관리비 오류 응답에서 코드·사유만(키·주소 없음)', () => {
    const xml = '<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</errMsg><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>';
    expect(apiErrorOf(403, xml)).toEqual({ http: 403, code: '30', message: 'SERVICE_KEY_IS_NOT_REGISTERED_ERROR' });
    const json = '{"OpenAPI_ServiceResponse":{"cmmMsgHeader":{"errMsg":"SERVICE_KEY_IS_NOT_REGISTERED_ERROR","returnReasonCode":"30"}}}';
    expect(apiErrorOf(403, json).code).toBe('30');
  });
  it('fetch-kapt는 테스트·verify에서 부르지 않는다(verify 단계에 fetch:kapt 없음)', async () => {
    const { VERIFY_STEPS } = await import('../../scripts/verify');
    expect(VERIFY_STEPS.some((s) => s.args.join(' ').includes('fetch:'))).toBe(false);
  });
});
