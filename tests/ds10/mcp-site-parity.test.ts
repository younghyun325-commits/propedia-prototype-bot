/**
 * DS10 S4(D531) 사이트 ↔ MCP 한 원천: MCP가 읽는 마스터 = 사이트 마스터, 전 단지 색·n/m·최근 실거래가가 사이트 함수 결과와 같음,
 * 링크 → 새 흐름 칸 표는 사이트 가져오기와 같은 함수, site_facts에는 내보내지 않는 값(공공 가격 단위값·관리비·공시지가·확인 전 규칙·그래프 점·걷는 분)이 없음.
 * DS14-C 추정가(최근 3개월 거래가 없는 평형의 "추정 ○억대")는 일부러 비교 대상에서 뺀 칸이다 — 사이트에만 있고 MCP에는 없음(D639, H-82).
 * verify의 test 단계에서 돈다.
 */
import { describe, expect, it } from 'vitest';
import { readLocalData } from '../../scripts/mcp/appCount';
import { loadListupData } from '../../scripts/listup/loadData';
import { countMatching, fieldsToEntries, getComplex, getComplexWithFacts, type FieldsInput } from '../../src/mcp/tools';
import { listupDataOf, siteFactsOf, siteListup, siteViewOf } from '../../src/mcp/siteView';
import fs from 'node:fs';
import path from 'node:path';
import { makeDataLoader, type McpData } from '../../src/mcp/data';
import { toFitColor } from '../../src/engine/listup/color';
import { listupRun } from '../../src/engine/listup/run';
import { matchOf } from '../../src/app/v2/list/listV2Model';
import { priceView } from '../../src/app/v2/list/priceView';
import { linkEntriesToConfirmedIntake, linkEntriesToIntakePuts } from '../../src/domain/linkIntake';
import { ROOT, TODAY } from '../listup/helpers';

const site = loadListupData(ROOT);
const rows = new Map(site.master.complexes.map((r) => [r.cx_id, r]));
const SETS: { name: string; fields: FieldsInput }[] = [
  { name: '조건 없음', fields: {} },
  { name: '실거주', fields: { 'listing.use': { value: 'live', said: true } } as FieldsInput },
  { name: '전세 놓기', fields: { 'listing.use': { value: 'jeonse', said: true } } as FieldsInput },
  { name: '오피스텔만', fields: { 'listing.assetTypes': { value: ['officetel'], said: true } } as FieldsInput },
];

describe('DS10 S4 사이트 ↔ MCP 한 원천', async () => {
  const mcp = (await readLocalData(ROOT, TODAY)) as McpData;

  it('MCP가 읽는 단지 마스터·규제 = 사이트 목록이 읽는 파일', () => {
    expect(mcp.master).toEqual(site.master);
    expect(mcp.files.regulations).toEqual(site.regulations);
  });

  for (const s of SETS) {
    it(`${s.name}: 전 단지 색·n/m·최근 실거래가 = 사이트 함수(돈 없이)`, () => {
      const { entries } = fieldsToEntries(s.fields);
      const m = siteListup(entries, listupDataOf(mcp.master!, mcp.files.regulations), TODAY);
      // 사이트 쪽: 같은 조건을 사이트 칸으로 바꿔(사이트 가져오기와 같은 표) 사이트 자료로 엔진 실행
      const sr = listupRun({ fields: linkEntriesToConfirmedIntake(entries, `${TODAY}T00:00:00.000Z`), money: null }, site, { today: TODAY });
      const bad: string[] = [];
      for (const row of site.master.complexes) {
        const v = siteViewOf(row.cx_id, m, mcp.master!.complexes.find((x) => x.cx_id === row.cx_id));
        const item = sr.items.find((x) => x.cx_id === row.cx_id);
        const ex = sr.excluded.find((x) => x.cx_id === row.cx_id);
        const color = toFitColor((item ?? ex)!, null);
        const mm = item ? matchOf(item) : null;
        const pv = priceView(rows.get(row.cx_id), item?.fitAreas ?? []);
        const want = { color, met: mm && mm.total > 0 ? mm.met : null, total: mm && mm.total > 0 ? mm.total : null, price: pv.main };
        const got = { color: v?.color, met: v?.match?.met ?? null, total: v?.match?.total ?? null, price: v?.recent_price?.text ?? null };
        if (JSON.stringify(want) !== JSON.stringify(got)) bad.push(row.cx_id);
      }
      expect(bad).toEqual([]);
      expect(m.items.length + m.excluded.length).toBe(site.master.complexes.length);
    });
  }

  it('링크 → 사이트 칸 표 하나(MCP는 확인한 값으로)', () => {
    const { entries } = fieldsToEntries({ 'listing.use': { value: 'jeonse', said: true }, 'listing.assetTypes': { value: ['apartment'], said: true } } as FieldsInput);
    const puts = linkEntriesToIntakePuts(entries);
    const fields = linkEntriesToConfirmedIntake(entries, 'T');
    expect(puts.map((p) => p.key).sort()).toEqual(Object.keys(fields).sort());
    for (const p of puts) expect((fields as Record<string, { value: unknown; confirmed: boolean }>)[p.key]).toMatchObject({ value: p.value, confirmed: true });
  });

  it('get_complex: site_view = siteViewOf, site_facts는 허용 목록만(내보내지 않는 값 없음)·돈 칸 없음', async () => {
    for (const id of ['kapt:A13583507', site.master.complexes[10]!.cx_id, site.master.complexes.find((x) => x.type === 'officetel')!.cx_id]) {
      const out = await getComplexWithFacts(id, mcp, {});
      expect('found' in out).toBe(false);
      if ('found' in out) continue;
      const want = siteViewOf(id, siteListup({}, listupDataOf(mcp.master!, mcp.files.regulations), TODAY), rows.get(id));
      expect(out.site_view).toEqual(want);
      const ids = (out.site_facts ?? []).map((f) => f.id);
      expect(ids.length).toBeGreaterThan(0);
      for (const fid of ids) expect(fid).not.toMatch(/^(pub_price|fee\.|land_price|rule\.|media\.|plan\.)|points_36m|walk_min/);
      expect(JSON.stringify(out)).not.toMatch(/ownMoneyMan|lowMan|highMan/);
      // DS14-C(D639): 추정가는 일부러 MCP에서 뺀 칸 — 사이트 카드·사이드바에만 있고 site_view·site_facts에는 없음(같음 비교 대상 밖, 관문 H-82)
      expect(JSON.stringify(out)).not.toMatch(/추정 \d|억대|complex-estimate|est_recent/);
    }
    // 사실 파일을 못 읽어도 site_view는 있음
    const noFacts = getComplex('kapt:A13583507', { ...mcp, readFacts: null }, {});
    expect('found' in noFacts ? null : noFacts.site_view).toBeTruthy();
  });

  it('count_matching site_counts = 사이트 지도 점 셈(남은 + 빠진 단지 = 전 단지)', () => {
    const out = countMatching({}, null, mcp);
    const sum = Object.values(out.site_counts!).reduce((a, b) => a + b, 0);
    expect(sum).toBe(site.master.complexes.length);
  });

  it('사실 파일이 없으면 빈 목록', () => {
    expect(siteFactsOf(null)).toEqual([]);
  });

  it('운영 읽기(makeDataLoader)로도 단지별 사실 파일을 읽는다(목록 밖 파일)', async () => {
    const readLocal = (rel: string) => {
      const p = path.join(ROOT, 'public/data', rel);
      return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
    };
    const loader = makeDataLoader({ readLocal, fetchFn: (() => Promise.reject(new Error('네트워크 없음'))) as typeof fetch });
    const d = await loader.load('http://localhost');
    const out = await getComplexWithFacts('kapt:A13583507', d as McpData, {});
    expect('found' in out ? [] : out.site_facts ?? []).not.toHaveLength(0);
    // 진단 줄은 목록 파일만
    expect(loader.diag()!.rows.every((r) => !r.file.startsWith('gangnam/complex-facts/'))).toBe(true);
  }, 60_000);
});
