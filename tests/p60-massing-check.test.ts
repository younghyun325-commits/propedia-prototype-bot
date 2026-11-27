/**
 * P60 §4 계획 모형 검사: 가상 사업(fixture-view-a) 기록은 통과, 규칙마다 실패(또는 경고) 예시 하나씩.
 * 동 높이·바닥 높이 계산, 구역 안 지금 건물 숨김, 결과 파일이 기록과 같은지(check), 실제 기록 0개면 빈 목록.
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { describe, expect, it } from 'vitest';
import { buildMassing, checkMassing, MASSING_RULES, type MassingContext } from '../scripts/massing/core';
import { MassingYamlSchema, type MassingYaml } from '../scripts/massing/schema';
import { runMassing } from '../scripts/massing/build';
import { massingPaths, zonesOf } from '../scripts/massing/io';

const ROOT = path.resolve(__dirname, '..');
const base = (): MassingYaml =>
  MassingYamlSchema.parse(YAML.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'future-view', 'massing', 'fixture-view-a.yaml'), 'utf8')));
const zone = zonesOf(massingPaths(ROOT, true)).get('fixture-view-a')!;
const ctx: MassingContext = { zone, existing: [] };
const run = (y: MassingYaml, c: MassingContext = ctx) => checkMassing(y, buildMassing(y, c), c);
const rules = (y: MassingYaml, c?: MassingContext) => run(y, c).map((p) => `${p.level}:${p.rule}`);

describe('P60 계획 모형 검사', () => {
  it('가상 사업 기록은 실패·경고 없음, 높이 = (저층 + 층수) × 층고', () => {
    const y = base();
    expect(run(y)).toEqual([]);
    const b = buildMassing(y, ctx);
    const t104 = b.file.features.find((f) => f.properties.id === '104')!.properties;
    expect(t104).toMatchObject({ floors: 20, base_floors: 2, height: 66, base_height: 6, part: 'tower', floors_source: 'rendering_estimate' });
    expect(b.index).toMatchObject({ building_count: 4, tower_count: 3, max_floors: 35, floors_by_source: { notice: 0, rendering_estimate: 3, unknown: 1 } });
  });
  it('다각형: 자기 교차', () => {
    const y = base();
    y.buildings[0]!.footprint_px = [[200, 200], [420, 320], [420, 200], [200, 320]];
    expect(rules(y)).toContain('fail:polygon');
  });
  it('구역 밖으로 나간 동(95% 미만)', () => {
    const y = base();
    y.buildings[0]!.footprint_px = [[0, 200], [300, 200], [300, 320], [0, 320]];
    expect(rules(y)).toContain('fail:inside_zone');
  });
  it('동끼리 겹침 5% 초과(탑-탑), 저층부-탑은 예외', () => {
    const y = base();
    y.buildings[1]!.footprint_px = [[300, 220], [500, 220], [500, 300], [300, 300]];
    expect(rules(y)).toContain('fail:overlap');
    expect(rules(base())).not.toContain('fail:overlap'); // 103(저층부) 위 104(탑)
  });
  it('고시 최고층수 초과(저층부 층 포함)', () => {
    const y = base();
    y.buildings[3]!.floors = 34; // 2 + 34 = 36 > 35
    expect(rules(y)).toContain('fail:max_floors');
  });
  it('바닥 면적 비율이 0.05~0.6 밖이면 경고, 고시 건폐율보다 크면 경고', () => {
    const y = base();
    y.buildings = [{ ...y.buildings[0]!, footprint_px: [[200, 200], [230, 200], [230, 230], [200, 230]] }];
    expect(rules(y)).toContain('warn:coverage');
    const z = base();
    z.notice.coverage_max_pct = 10;
    expect(run(z).find((p) => p.rule === 'coverage')?.message).toContain('고시 건폐율 10%');
    expect(MASSING_RULES.coverageRange).toEqual([0.05, 0.6]);
  });
  it('고시 동 수 ≠ 탑 동 수', () => {
    const y = base();
    y.notice.building_count = 5;
    expect(rules(y)).toContain('fail:building_count');
  });
  it('위치 오차: 5m 이하 통과 · 5~10m draft 경고(확정은 실패) · 10m 넘으면 실패', () => {
    const off = (m: number) => {
      const y = base();
      const p = y.georef.control_points[0]!;
      p.lnglat = [p.lnglat[0] - m / 88_300, p.lnglat[1]];
      return y;
    };
    expect(rules(off(1)).filter((r) => r.endsWith(':rms'))).toEqual([]);
    expect(rules(off(15))).toContain('warn:rms');
    const conf = off(15);
    Object.assign(conf, { status: 'confirmed', confirmed: true, traced_by: '영현', checked_on: '2026-11-28', checked_by: '영현' });
    expect(rules(conf)).toContain('fail:rms');
    expect(rules(off(40))).toContain('fail:rms');
  });
  it('confirmed: true인데 H-61 기록이 없거나, Claude가 그리고 Claude가 확인하면 실패', () => {
    const y = base();
    Object.assign(y, { status: 'confirmed', confirmed: true });
    expect(run(y).find((p) => p.rule === 'confirmed')?.message).toContain('H-61');
    Object.assign(y, { checked_on: '2026-11-28', checked_by: 'claude' });
    expect(run(y).some((p) => p.rule === 'confirmed' && p.message.includes('Claude'))).toBe(true);
  });
  it('층수 출처: 조감도 어림은 조감도 출처가 있어야 · 고시는 고시 표 출처 · 자료 없음은 고시 최고층수로 통일 · 그 밖 값은 형식 오류', () => {
    const y = base();
    y.sources = y.sources.filter((s) => s.kind !== 'rendering');
    expect(rules(y)).toContain('fail:floors_source');
    const n = base();
    n.buildings[0]!.floors_source = 'notice';
    expect(rules(n)).toContain('fail:floors_source');
    const u = base();
    u.buildings[0]!.floors = 30;
    expect(rules(u)).toContain('fail:floors_source');
    const raw = YAML.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'future-view', 'massing', 'fixture-view-a.yaml'), 'utf8'));
    raw.buildings[0].floors_source = 'guess';
    expect(MassingYamlSchema.safeParse(raw).success).toBe(false);
  });
  it('구역 도형이 없는 사업(자료 대기)은 실패', () => {
    expect(rules(base(), { zone: null, existing: [] })).toContain('fail:zone');
  });
  it('구역 안 지금 건물(바닥 절반 이상, stale 제외)을 숨길 목록에', () => {
    const inZone = { id: 'b1', polys: [[[[127.0305, 37.5055], [127.0306, 37.5055], [127.0306, 37.5056], [127.0305, 37.5056], [127.0305, 37.5055]]]] as never };
    const stale = { ...inZone, id: 'b2', stale: true };
    const outside = { id: 'b3', polys: [[[[127.04, 37.51], [127.0401, 37.51], [127.0401, 37.5101], [127.04, 37.5101], [127.04, 37.51]]]] as never };
    expect(buildMassing(base(), { zone, existing: [inZone, stale, outside] }).file.hide_existing).toEqual(['b1']);
  });
  it('저장소: 실제 기록 0개(빈 목록), 가상 예시 결과 파일 = 기록으로 다시 만든 글(숨길 건물 목록 밖 — 그 대조는 verify check:massing)', () => {
    const real = runMassing(ROOT, false, { existing: [] });
    expect(real.built).toEqual([]);
    expect(fs.readFileSync(path.join(ROOT, 'public', 'data', 'massing', 'index.json'), 'utf8')).toBe([...real.files.values()][0]);
    const fx = runMassing(ROOT, true, { existing: [] });
    expect(fx.problems).toEqual([]);
    const outF = path.join(ROOT, 'tests', 'fixtures', 'future-view', 'out', 'massing', 'fixture-view-a.fixture.json');
    const saved = JSON.parse(fs.readFileSync(outF, 'utf8'));
    const rebuilt = JSON.parse(fx.files.get(outF)!);
    expect(saved.hide_existing.length).toBeGreaterThan(0);
    expect({ ...rebuilt, hide_existing: saved.hide_existing }).toEqual(saved);
  });
});
