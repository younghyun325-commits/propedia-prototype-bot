// A11a-1 E 단지 진행 · F 지표(픽스처 3종) · D 공휴일 수동 목록 형식·JSON 동기
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { itemProgress, type CallRecord } from '../../../src/engine/calls/itemProgress';
import { callMetrics, type MetricCall } from '../../../src/engine/calls/metrics';
import { diffHolidays, MANUAL_JSON, manualJson, manualProblems, readManualYaml } from '../../../scripts/holidays/manual';
import { loadHolidaySource } from '../../../src/engine/calls/holidaySet';

const SEL = ['A', 'B', 'C', 'D', 'E'].map((reg_no) => ({ reg_no }));
const rec = (reg_no: string, outcome: CallRecord['outcome']): CallRecord => ({ reg_no, outcome, called_at: '2026-12-02T11:00:00+09:00' });

describe('A11a-1 itemProgress', () => {
  it('아무도 안 걸었으면 첫 사무소', () => {
    expect(itemProgress([], SEL)).toEqual({ answered: 0, attempted: 0, done: false, next: 'A', reason: 'in_progress' });
  });
  it('응답 2곳에서 끝', () => {
    expect(itemProgress([rec('A', 'answered'), rec('B', 'no_answer'), rec('C', 'answered')], SEL)).toMatchObject({ answered: 2, attempted: 3, done: true, next: null, reason: 'answered_enough' });
  });
  it('4곳 시도에서 끝(무응답만 4곳)', () => {
    expect(itemProgress(['A', 'B', 'C', 'D'].map((r) => rec(r, 'no_answer')), SEL)).toMatchObject({ answered: 0, attempted: 4, done: true, reason: 'attempted_enough' });
  });
  it('수신 거부·없는 번호는 건너뜀, 다른 요청의 수신 거부도', () => {
    expect(itemProgress([rec('A', 'opt_out')], SEL).next).toBe('B');
    expect(itemProgress([rec('A', 'wrong_number')], SEL, new Set(['B'])).next).toBe('C');
  });
  it('같은 사무소를 두 번 걸어도 1곳으로 셈 · 사무소가 더 없으면 끝', () => {
    expect(itemProgress([rec('A', 'busy'), rec('A', 'answered')], SEL)).toMatchObject({ answered: 1, attempted: 1, next: 'B' });
    expect(itemProgress([rec('A', 'busy')], [{ reg_no: 'A' }])).toMatchObject({ done: true, reason: 'no_more_brokers' });
  });
});

const call = (item_id: string, outcome: MetricCall['outcome'], listing_exists: MetricCall['listing_exists'] = 'unknown', duration_sec = 60): MetricCall => ({ item_id, outcome, listing_exists, duration_sec });

describe('A11a-1 callMetrics', () => {
  it('픽스처 1: 기준 통과(응답 3/4 = 75% · 확보 2/2)', () => {
    const m = callMetrics([call('x', 'answered', 'yes', 90), call('x', 'no_answer', 'unknown', 10), call('y', 'answered', 'no', 80), call('y', 'answered', 'yes', 100)], ['x', 'y']);
    expect(m).toMatchObject({ calls: 4, answered: 3, responseRate: 0.75, items: 2, itemsKnown: 2, availabilityRate: 1, avgDurationSec: 70, refusals: 0, meetsGate: { responseRate: true, availabilityRate: true } });
  });
  it('픽스처 2: 기준 미달(거부 섞임, 통화 못 한 단지도 분모)', () => {
    const m = callMetrics([call('x', 'refused'), call('x', 'opt_out'), call('x', 'answered', 'unknown'), call('y', 'answered', 'yes')], ['x', 'y', 'z']);
    expect(m.responseRate).toBe(0.5);
    expect(m.itemsKnown).toBe(1);
    expect(m.availabilityRate).toBeCloseTo(1 / 3);
    expect(m.refusals).toBe(2);
    expect(m.meetsGate).toEqual({ responseRate: false, availabilityRate: false });
  });
  it('픽스처 3: 통화 0건이면 비율 null(0%로 만들지 않음)', () => {
    expect(callMetrics([], ['x'])).toMatchObject({ calls: 0, responseRate: null, availabilityRate: 0, avgDurationSec: null, meetsGate: { responseRate: null, availabilityRate: false } });
    expect(callMetrics([], []).availabilityRate).toBeNull();
  });
});

describe('A11a-1 공휴일 수동 목록', () => {
  const ROOT = path.resolve(__dirname, '../../..');
  const m = readManualYaml(ROOT);
  it('형식 문제 없음 · 엔진 JSON = yaml', () => {
    expect(manualProblems(m)).toEqual([]);
    expect(fs.readFileSync(MANUAL_JSON(ROOT), 'utf8')).toBe(manualJson(m));
  });
  it('확인 전이면 엔진이 확인 전 수동 목록으로 읽음(통화는 막힘) · 확인되면 confirmed_by 필요', () => {
    const s = loadHolidaySource();
    if (m.status === 'draft') expect(s).toMatchObject({ kind: 'manual', confirmed: false });
    expect(manualProblems({ ...m, status: 'confirmed', confirmed_by: null })).not.toEqual([]);
    expect(manualProblems({ ...m, status: 'confirmed', confirmed_by: '영현', confirmed_on: '2026-12-02' })).toEqual([]);
  });
  it('모든 날짜에 출처가 있고 짐작한 날(비운 날)은 missing에 적혀 있다', () => {
    expect(m.days.every((d) => m.sources.some((s) => s.id === d.source && s.url.startsWith('https://')))).toBe(true);
    expect(m.missing.length).toBeGreaterThan(0);
  });
  it('API 목록과 비교(같은 해만)', () => {
    expect(diffHolidays([{ date: '2027-01-01' }, { date: '2027-05-05' }], [{ date: '2027-01-01' }, { date: '2028-01-01' }], [2027])).toEqual({ onlyApi: ['2027-05-05'], onlyManual: [] });
  });
});
