/**
 * P49 A-2 같은 자리의 옛 단지·새 단지 기록. 원본 지도 단지(실거래 신고)는 PNU로 이 앱 단지와 이어진다(P13 joinComplexes).
 * 재건축으로 같은 필지에 새 단지가 들어선 곳은 원본 기록이 옛 단지(래미안 레벤투스 2026 ↔ 원본 '삼호' 1984)라, 새 단지 카드가 옛 기록을 보였다.
 * 고침: 연결·위치(필지 대표점)는 그대로 두고(판정 입력 불변), 원본 기록이 1년 넘게 이른 옛 단지면 점에 originPrevious를 붙여 카드가 접힌 줄
 * "같은 자리의 이전 단지 기록(○○, n년)"로만 보인다(지우지 않음). 비교 표본: 청담2차e편한세상(2005 ↔ 원본 2006, 1년 차이 — 같은 단지, 표시 없음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isPreviousOriginRecord, joinComplexes, type AppApt, type OriginApt } from '../src/features/map/joinComplexes';
import { applyPnuOverrides, forcedLinks } from '../src/lib/pnuOverrides';
import { ORIGIN_PREVIOUS_COPY } from '../src/features/map/copy/originPrevious';
import { forbiddenIn } from '../src/lib/wording';

const ROOT = path.resolve(__dirname, '..');
const rd = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as T;
type Cx = { complex_id: string; name: string; bjd_code: string; pnu: string | null; apt_seqs: string[]; lat: number | null; lon: number | null; approved_on: string | null; build_year: number | null };
const cx = rd<{ complexes: Cx[] }>('public/data/gangnam/complexes.json').complexes;
const ov = rd<{ overrides: { complex_id: string; pnu?: string; originId?: string | null }[] }>('public/data/gangnam/complex-pnu-overrides.json').overrides;
const origin = rd<{ features: { properties: OriginApt }[] }>('public/data/map/layers/apartments.geojson').features.map((f) => f.properties);
const yearOf = (c: Cx) => (c.approved_on ? Number(c.approved_on.slice(0, 4)) : c.build_year);
const base = (withYear: boolean): AppApt[] =>
  applyPnuOverrides(
    cx.map((c) => ({ complex_id: c.complex_id, name: c.name, bjd_code: c.bjd_code, pnu: c.pnu, apt_seqs: c.apt_seqs, lat: c.lat, lon: c.lon, ...(withYear ? { build_year: yearOf(c) } : {}) })),
    ov,
  );
const LEVENTUS = 'kapt:A10019854';
const CHEONGDAM2 = 'kapt:A10024640';

describe('P49 isPreviousOriginRecord', () => {
  it('원본 건축연도가 1년 넘게 이르면 이전 단지(P34 D24와 같은 1년 문턱)', () => {
    expect(isPreviousOriginRecord(2026, 1984)).toBe(true);
    expect(isPreviousOriginRecord(2006, 2005)).toBe(false);
    expect(isPreviousOriginRecord(2005, 2006)).toBe(false);
    expect(isPreviousOriginRecord(2007, 2005)).toBe(true);
    expect(isPreviousOriginRecord(null, 1984)).toBe(false);
    expect(isPreviousOriginRecord(2026, null)).toBe(false);
  });
});

describe('P49 실제 자료: 래미안 레벤투스 ↔ 삼호', () => {
  const withY = joinComplexes(origin, base(true), [], () => 'gray', forcedLinks(ov));
  const noY = joinComplexes(origin, base(false), [], () => 'gray', forcedLinks(ov));
  it('래미안 레벤투스: 원본 기록이 같은 자리의 이전 단지(삼호, 1984년)로 표시', () => {
    const p = withY.points.find((x) => x.complexId === LEVENTUS)!;
    expect(p.originId).toBe('apt:11680-335');
    expect(p.originPrevious).toEqual({ name: '삼호', year: 1984 });
    expect(ORIGIN_PREVIOUS_COPY.head(p.originPrevious!.name, p.originPrevious!.year)).toBe('같은 자리의 이전 단지 기록(삼호, 1984년)');
  });
  it('청담2차e편한세상(1년 차이): 같은 단지 — 표시 없음', () => {
    const p = withY.points.find((x) => x.complexId === CHEONGDAM2)!;
    expect(p.originId).not.toBeNull();
    expect(p.originPrevious).toBeUndefined();
  });
  it('강남구 전체에서 이전 단지 표시는 래미안 레벤투스 한 곳(조사 docs/plan/P49-link-survey.md)', () => {
    expect(withY.points.filter((p) => p.originPrevious).map((p) => p.complexId)).toEqual([LEVENTUS]);
  });
  it('판정 불변: 연결·위치·통계가 표시 전과 같다(교육·역 거리 입력 그대로)', () => {
    expect([...withY.links.entries()]).toEqual([...noY.links.entries()]);
    expect(withY.stats).toEqual(noY.stats);
    const strip = (ps: typeof withY.points) =>
      ps.map((p) => {
        const rest = { ...p };
        delete rest.originPrevious;
        return rest;
      });
    expect(strip(withY.points)).toEqual(noY.points);
    expect(withY.noLocation).toEqual(noY.noLocation);
  });
  it('원본 지도 스냅샷 파일은 그대로(삼호 기록이 남아 있음)', () => {
    expect(origin.find((o) => o.id === 'apt:11680-335')?.name).toBe('삼호');
  });
  it('문구에 금지어가 없다', () => {
    for (const t of [ORIGIN_PREVIOUS_COPY.summary, ORIGIN_PREVIOUS_COPY.none, ORIGIN_PREVIOUS_COPY.note, ORIGIN_PREVIOUS_COPY.head('삼호', 1984)]) expect(forbiddenIn(t)).toEqual([]);
  });
});
