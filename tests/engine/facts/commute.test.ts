// A03b J 통근 사실 읽기(목적지별 파일) — 픽스처만
import { describe, expect, it } from 'vitest';
import { commuteFact, type HubFile } from '../../../src/engine/facts/commute';
import { emptyHubFile, hubFileProblems } from '../../../scripts/commute/build-matrix';

const file = (o: Partial<HubFile>): HubFile => ({ ...emptyHubFile({ id: 'gangnam', name: '강남역' }), ...o });

describe('commuteFact', () => {
  it('까닭 네 가지: 파일 없음·계산 안 함·시험 표본·파일에 없는 단지', () => {
    expect(commuteFact('kapt:A1', 'gangnam', null)).toMatchObject({ value: null, status: 'unknown', reason: 'no_file' });
    expect(commuteFact('kapt:A1', 'gangnam', file({}))).toMatchObject({ status: 'unknown', reason: 'not_computed' });
    const sample = file({ status: 'sample', computed_on: '2026-12-01', minutes: { 'kapt:A1': 25 }, transfers: { 'kapt:A1': 1 } });
    expect(commuteFact('kapt:A1', 'gangnam', sample)).toMatchObject({ value: null, status: 'unknown', reason: 'sample_only' });
    const ok = file({ status: 'ok', computed_on: '2026-12-01', minutes: { 'kapt:A1': 25 }, transfers: { 'kapt:A1': 1 } });
    expect(commuteFact('kapt:A2', 'gangnam', ok)).toMatchObject({ value: null, reason: 'not_in_file' });
  });
  it('ok + 값 → 분·환승, 출처·계산일', () => {
    const ok = file({ status: 'ok', computed_on: '2026-12-01', minutes: { 'kapt:A1': 25 }, transfers: { 'kapt:A1': 1 } });
    expect(commuteFact('kapt:A1', 'gangnam', ok)).toMatchObject({ id: 'transit.commute.gangnam', value: { minutes: 25, transfers: 1 }, status: 'ok', as_of: '2026-12-01' });
    expect(commuteFact('kapt:A1', 'gangnam', ok).source).toContain('ODsay');
  });
  it('목적지 파일 모양 검사', () => {
    expect(hubFileProblems(file({}), 'gangnam')).toEqual([]);
    expect(hubFileProblems(file({ minutes: { x: 3 } }), 'gangnam').join()).toContain('empty인데 값');
    expect(hubFileProblems(file({ status: 'sample', minutes: { x: 3 } }), 'gangnam').join()).toContain('computed_on');
    expect(hubFileProblems(file({ status: 'sample', computed_on: '2026-12-01', minutes: { x: 3.5 } }), 'gangnam').join()).toContain('분');
  });
});
