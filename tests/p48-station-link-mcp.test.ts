/**
 * P48 D129 '역 가까움' 기준(m)을 조건 링크(`#c=2.` 선택 칸 sm)·붙여넣기·연결 코드·MCP에 싣는다.
 * 링크에 실림·옛 링크는 기준 없음(개수 세기 500m) · 목록 밖 값 → 500m + 보고 줄 · 해석기가 모르는 짧은 키는 버린 목록에만 두고 나머지를 읽음 ·
 * MCP 양식 칸 · build_condition_link·count_matching·send_conditions가 값을 받음 · 돈 칸 거부 그대로.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { conditionLinkUrl, encodeLink, readConditionLink, DROP_REASON_TEXT, type LinkEntry } from '../src/domain/conditionLink';
import { STATION_LINK_KEY, STATION_OFF_LIST_TEXT, readStationValue } from '../src/domain/stationLink';
import { answerJsonToLink } from '../src/domain/aiAnswer';
import { buildConditionLink, countMatching, fieldsToEntries, getConditionForm, forbiddenInResult, TOOL_TEXT } from '../src/mcp/tools';
import { countForEntries, type LinkCountData } from '../src/domain/linkCount';
import { readLocalData } from '../scripts/mcp/appCount';
import { MemoryConnectStore } from '../api/_lib/connectStore';
import { issueCode, sendToCode, takeCode } from '../src/mcp/connect';
import { takeToLink } from '../src/lib/connectClient';

const STATION: Record<string, LinkEntry> = { 'pref.station_near': { value: { selected: true, level: 'must' }, s: 'said' } };
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o), 'utf8').toString('base64url');

describe('P48 링크 선택 칸 sm', () => {
  it('싣고 다시 읽으면 같은 값, 항목은 그대로', () => {
    const url = conditionLinkUrl('https://x.test', STATION, { stationM: 700 });
    const r = readConditionLink(url);
    if (!r.ok) throw new Error('못 읽음');
    expect(r.link.stationM).toBe(700);
    expect(r.link.entries['pref.station_near']).toEqual(STATION['pref.station_near']);
    expect(r.link.dropped).toEqual([]);
  });
  it('옛 링크(sm 없음)는 기준 없음 — 받는 쪽 그대로, 형식 버전은 2 그대로', () => {
    const p = encodeLink(STATION);
    expect(p.startsWith('2.')).toBe(true);
    const r = readConditionLink(p);
    if (!r.ok) throw new Error('못 읽음');
    expect(r.link.stationM).toBeUndefined();
  });
  it('목록 밖 값(600)·글자 값은 500m + 보고 줄 "역 기준 값이 목록에 없어 500m로 봤어요"', () => {
    const r = readConditionLink(`2.${b64({ pstation_near: ['m', 's'], sm: 600 })}`);
    if (!r.ok) throw new Error('못 읽음');
    expect(r.link.stationM).toBe(500);
    expect(r.link.dropped).toEqual([{ key: STATION_LINK_KEY, reason: 'station_off_list' }]);
    expect(DROP_REASON_TEXT.station_off_list).toBe(STATION_OFF_LIST_TEXT);
    expect(STATION_OFF_LIST_TEXT).toBe('역 기준 값이 목록에 없어 500m로 봤어요');
    expect(readStationValue('1000m')).toEqual({ stationM: 1000, offList: false });
    expect(readStationValue({ value: '700' })).toEqual({ stationM: 700, offList: false });
    expect(readStationValue('')).toBeNull();
  });
  it('해석기는 모르는 짧은 키를 버린 목록에만 두고 나머지를 읽는다(옛 앱이 sm을 받아도 링크가 깨지지 않는 근거)', () => {
    const r = readConditionLink(`2.${b64({ pstation_near: ['m', 's'], zz: 1, qq: [1, 's'] })}`);
    if (!r.ok) throw new Error('못 읽음');
    expect(r.link.entries['pref.station_near']).toBeTruthy();
    expect(r.link.dropped.map((d) => d.reason)).toEqual(['unknown_key', 'unknown_key']);
  });
  it('v1 링크 fields에 preferences.stationM이 있어도 받는다', () => {
    const r = readConditionLink(b64({ v: 1, fields: { 'listing.use': 'live', [STATION_LINK_KEY]: 300 } }));
    if (!r.ok) throw new Error('못 읽음');
    expect(r.link.stationM).toBe(300);
  });
});

describe('P48 붙여넣기·연결 코드', () => {
  it('붙여넣기 JSON의 preferences.stationM을 읽는다(조건 항목 수에는 넣지 않음)', () => {
    const l = answerJsonToLink({ fields: { 'pref.station_near': { value: 'must', basis: 'said' }, [STATION_LINK_KEY]: { value: '700', basis: 'said' } } })!;
    expect(l.stationM).toBe(700);
    expect(Object.keys(l.entries)).toEqual(['pref.station_near']);
  });
  it('send_conditions → 앱이 받으면(takeCode → takeToLink) 같은 기준', async () => {
    const store = new MemoryConnectStore();
    const now = Date.now();
    const iss = await issueCode(store, 'ip', now);
    if (!iss.ok) throw new Error('발급 실패');
    const { entries, dropped, stationM } = fieldsToEntries({ 'pref.station_near': { value: 'must' }, [STATION_LINK_KEY]: { value: 1000 } });
    expect(stationM).toBe(1000);
    const out = await sendToCode(store, iss.out.code, entries, dropped, 'ip', now, { stationM });
    expect(out.status).toBe('ok');
    const t = await takeCode(store, iss.out.code, iss.out.secret);
    expect(t.stationM).toBe(1000);
    expect(takeToLink(t)!.stationM).toBe(1000);
  });
});

describe('P48 MCP', () => {
  let data: LinkCountData;
  beforeAll(async () => {
    data = await readLocalData(process.cwd(), '2026-11-24');
  }, 60_000);
  it('get_condition_form: 역 가까움 바로 뒤에 기준 칸(300·500·700·1000, 입지 묶음, 직선거리 안내)', () => {
    const f = getConditionForm();
    const i = f.fields.findIndex((x) => x.key === 'pref.station_near');
    const s = f.fields[i + 1]!;
    expect(s.key).toBe(STATION_LINK_KEY);
    expect(s.group).toBe('place');
    expect(s.options!.map((o) => o.value)).toEqual(['300', '500', '700', '1000']);
    expect(s.hint).toContain('직선거리');
    expect(forbiddenInResult(f)).toEqual([]);
  });
  it('도구 설명 셋에 "역 기준은 직선거리" 한 줄', () => {
    for (const t of ['build_condition_link', 'count_matching', 'send_conditions'] as const) expect(TOOL_TEXT[t].description).toContain('역 기준은 직선거리');
  });
  it('build_condition_link: 링크에 실리고 앱이 읽으면 같은 값, 목록 밖이면 500 + 보고 줄', () => {
    const a = buildConditionLink({ 'pref.station_near': { value: 'must' }, [STATION_LINK_KEY]: { value: 300 } }, 'https://x.test');
    const r = readConditionLink(a.link);
    expect(r.ok && r.link.stationM).toBe(300);
    expect(a.filled).toBe(1);
    const b = buildConditionLink({ [STATION_LINK_KEY]: { value: 650 } }, 'https://x.test');
    expect(b.dropped).toEqual([{ key: STATION_LINK_KEY, reason: 'station_off_list', text: STATION_OFF_LIST_TEXT }]);
    const rb = readConditionLink(b.link);
    expect(rb.ok && rb.link.stationM).toBe(500);
  });
  it('count_matching: 기준을 받으면 그 값으로 세고, 없으면 500m와 같다', () => {
    const must = { 'pref.station_near': { value: 'must' } };
    const none = countMatching(must, null, data).counts;
    const m500 = countMatching({ ...must, [STATION_LINK_KEY]: { value: 500 } }, null, data).counts;
    const m300 = countMatching({ ...must, [STATION_LINK_KEY]: { value: 300 } }, null, data).counts;
    const m1000 = countMatching({ ...must, [STATION_LINK_KEY]: { value: 1000 } }, null, data).counts;
    expect(m500).toEqual(none);
    // 기준이 넓을수록 '역 가까움 꼭' 때문에 빨강인 단지가 줄어든다
    expect(m300.red).toBeGreaterThan(m500.red);
    expect(m1000.red).toBeLessThan(m500.red);
    expect(countForEntries({}, data).counts).toEqual(countForEntries({}, data, { stationM: 1000 }).counts);
  });
  it('돈 칸은 그대로 거부', () => {
    const r = fieldsToEntries({ 'funding.totalAssetsMan': { value: 50000, basis: 'said' }, [STATION_LINK_KEY]: { value: 700 } });
    expect(r.entries).toEqual({});
    expect(r.dropped.map((d) => d.reason)).toEqual(['not_allowed']);
    expect(r.stationM).toBe(700);
  });
});
