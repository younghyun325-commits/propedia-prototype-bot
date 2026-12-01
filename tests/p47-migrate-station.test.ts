/**
 * P47 D121 옛 역 조건(station_5min·station_10min) → 역 가까움(station_near, 기준 500m).
 * 저장값(persist v14 섹션·프로필·최근 분석), 강도 보존·둘 다면 '꼭', 안내 한 번, 링크·붙여넣기·MCP(build_condition_link·send_conditions가 쓰는 fieldsToEntries)도 같은 규칙.
 */
import { describe, expect, it } from 'vitest';
import { ANALYSIS_STORE_VERSION, migrateAnalysisState, migrateProfileV14, migrateStationSectionsV14 } from '../src/store/analysis';
import { readConditionLink } from '../src/domain/conditionLink';
import { parseAiAnswer } from '../src/domain/aiAnswer';
import { buildConditionLink, fieldsToEntries } from '../src/mcp/tools';
import { normalizeStationM, STATION_DEFAULT_M } from '../src/config/station';

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o), 'utf8').toString('base64url');
type L = Record<string, unknown>;

describe('P47 persist v14 섹션', () => {
  it('버전 19(A09a-2 — v14 내용은 그대로)', () => expect(ANALYSIS_STORE_VERSION).toBe(19));
  it('역세권 10분(꼭) → 역 가까움(꼭), 안내 표시, 기준은 저장하지 않고 기본 500m', () => {
    const s = migrateStationSectionsV14({ conditions: { preferences: ['station_10min', 'elementary'] }, preferences: {} }, true);
    expect((s.conditions as L).preferences).toEqual(['station_near', 'elementary']);
    expect(s.preferences).toEqual({ stationMigrated: true });
    expect(normalizeStationM((s.preferences as L).stationM)).toBe(STATION_DEFAULT_M);
  });
  it("'있으면 좋음'은 보존, 둘 다면 더 강한 쪽('꼭')", () => {
    const nice = migrateStationSectionsV14({ conditions: { preferences: ['station_5min'] }, preferences: { levels: { station_5min: 'nice' } } }, true);
    expect((nice.preferences as L).levels).toEqual({ station_near: 'nice' });
    const both = migrateStationSectionsV14(
      { conditions: { preferences: ['station_5min', 'station_10min'] }, preferences: { levels: { station_5min: 'nice' } } },
      true,
    );
    expect((both.conditions as L).preferences).toEqual(['station_near']);
    expect((both.preferences as L).levels).toBeUndefined();
  });
  it('옛 id가 없으면 그대로(안내 없음)', () => {
    const s = { conditions: { preferences: ['elementary'] }, preferences: {} };
    expect(migrateStationSectionsV14(s, true)).toBe(s);
  });
  it('v13 저장값 전체: 지금 상태는 안내 한 번, 최근 분석 스냅샷은 안내 없이 옮김', () => {
    const st = migrateAnalysisState(
      {
        conditions: { preferences: ['station_5min'] },
        preferences: {},
        recent: [{ id: 'r', sections: { conditions: { preferences: ['station_10min'] }, preferences: {} } }],
        conditionProfile: null,
      },
      13,
    ) as L;
    expect((st.conditions as L).preferences).toEqual(['station_near']);
    expect((st.preferences as L).stationMigrated).toBe(true);
    const r = (st.recent as L[])[0]!.sections as L;
    expect((r.conditions as L).preferences).toEqual(['station_near']);
    expect((r.preferences as L).stationMigrated).toBeUndefined();
  });
  it('v14 저장값은 다시 옮기지 않는다', () => {
    const st = migrateAnalysisState({ conditions: { preferences: ['station_near'] }, preferences: {}, conditionProfile: null }, 14) as L;
    expect((st.preferences as L).stationMigrated).toBeUndefined();
  });
});

describe('P47 persist v14 조건 프로필', () => {
  const f = (selected: boolean, level: 'must' | 'nice', source = 'user') => ({ value: { selected, level }, source, locked: false, confirmed: false, updatedAt: '' });
  it("두 칸 → 'pref.station_near' 하나, 더 강한 값(꼭)", () => {
    const p = migrateProfileV14({ fields: { 'pref.station_5min': f(true, 'nice'), 'pref.station_10min': f(true, 'must', 'said') } }, 13) as { fields: L };
    expect(Object.keys(p.fields)).toEqual(['pref.station_near']);
    expect((p.fields['pref.station_near'] as L).value).toEqual({ selected: true, level: 'must' });
    expect((p.fields['pref.station_near'] as L).source).toBe('said');
  });
  it('v14면 그대로', () => {
    const x = { fields: { 'pref.station_5min': f(true, 'nice') } };
    expect(migrateProfileV14(x, 14)).toBe(x);
  });
});

describe('P47 링크·붙여넣기·MCP로 온 옛 id', () => {
  it('링크 v2 옛 짧은 키 → pref.station_near(둘이면 꼭)', () => {
    const r = readConditionLink(`#c=2.${b64({ pstation_5min: ['n', 'l'], pstation_10min: ['m', 's'] })}`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(Object.keys(r.link.entries)).toEqual(['pref.station_near']);
    expect(r.link.entries['pref.station_near']!.value).toEqual({ selected: true, level: 'must' });
    expect(r.link.dropped).toEqual([]);
  });
  it('링크 v1 옛 키도 받는다', () => {
    const r = readConditionLink(`#c=${b64({ v: 1, fields: { 'pref.station_10min': 'nice' } })}`);
    expect(r.ok && r.link.entries['pref.station_near']?.value).toEqual({ selected: true, level: 'nice' });
  });
  it('붙여넣기(AI 답 JSON) 옛 키', () => {
    const r = parseAiAnswer('```propedia\n{"pref.station_5min": {"value": "must", "basis": "said"}}\n```');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.link.entries['pref.station_near']?.value).toEqual({ selected: true, level: 'must' });
  });
  it('MCP fieldsToEntries(build_condition_link·send_conditions 공통) 옛 키 받음, 둘이면 꼭', () => {
    const { entries, dropped } = fieldsToEntries({ 'pref.station_5min': { value: 'nice' }, 'pref.station_10min': { value: 'must', basis: 'said' } });
    expect(dropped).toEqual([]);
    expect(Object.keys(entries)).toEqual(['pref.station_near']);
    expect(entries['pref.station_near']!.value).toEqual({ selected: true, level: 'must' });
    const link = buildConditionLink({ 'pref.station_10min': { value: 'must' } }, 'https://example.test');
    const back = readConditionLink((link as { link: string }).link);
    expect(back.ok && Object.keys(back.link.entries)).toEqual(['pref.station_near']);
  });
});
