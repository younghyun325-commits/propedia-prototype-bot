/**
 * A03b I-3 통근 사실 — 목적지별 파일 public/data/gangnam/commute/<hub_id>.json 하나에서만 읽는다(단지별 사실 파일에는 넣지 않음 — 파일 크기).
 * 리스트업(A04)은 이 함수만 쓴다. `status: sample`(시험 표본, D291)은 리스트용으로 unknown(sample_only) — 화면·리스트에 쓰지 않는다.
 * 결과 칸은 경로 API의 가장 짧은 경로 총 시간(분)·환승 횟수뿐(D291). 직선거리로 시간을 만들지 않는다.
 */
import type { Fact } from './types';

export interface HubFile {
  hub_id: string;
  hub_name: string;
  /** empty 아직 계산 안 함 · sample 시험 표본(20건 이하) · ok 전체 계산(H-66 뒤 영현 님 지시로만) */
  status: 'empty' | 'sample' | 'ok';
  computed_on: string | null;
  source: string;
  basis: string;
  /** 단지 id → 분 */
  minutes: Record<string, number>;
  /** 단지 id → 환승 횟수 */
  transfers: Record<string, number>;
}

export const COMMUTE_SOURCE = 'ODsay searchPubTransPathT';
export const COMMUTE_BASIS = '평시(시간대 지정 없음)';
export const commuteFactId = (hubId: string) => `transit.commute.${hubId}`;

export function commuteFact(cxId: string, hubId: string, hubFile: HubFile | null): Fact {
  const id = commuteFactId(hubId);
  const unknown = (reason: string, f: HubFile | null): Fact => ({
    id,
    value: null,
    unit: '분·환승',
    source: f ? `${f.source}(commute/${hubId}.json)` : `통근 시간(commute/${hubId}.json)`,
    as_of: null,
    status: 'unknown',
    reason,
  });
  if (!hubFile) return unknown('no_file', null);
  if (hubFile.status === 'sample') return unknown('sample_only', hubFile);
  if (hubFile.status !== 'ok') return unknown('not_computed', hubFile);
  const m = hubFile.minutes[cxId];
  if (typeof m !== 'number') return unknown('not_in_file', hubFile);
  const t = hubFile.transfers[cxId];
  return {
    id,
    value: { minutes: m, transfers: typeof t === 'number' ? t : null },
    unit: '분·환승',
    source: `${hubFile.source}(commute/${hubId}.json, ${hubFile.basis})`,
    as_of: hubFile.computed_on,
    status: 'ok',
  };
}
