/**
 * P11 B-4 S13 지도 대시보드 연결 화면 문구와 단지 행(순수 함수). 화면은 src/pages/analyze/S13MapPage.tsx.
 */
import type { GosiFile } from '../data/gosi';
import type { AssetType } from '../engine/areaBand';
import type { Place } from '../engine/placeAddress';
import { dongComplexes, type RegionsInput } from '../engine/regions';
import { complexGosiLines } from './gosiView';
import type { PlaceLookup } from './placeView';

export const S13_INTRO = [
  '단지를 고르면 Propedia 지도 대시보드가 새 탭으로 열려요.',
  '대시보드에서는 그 땅의 토지 정보, 계획·사업 고시, 사업 진행 단계를 볼 수 있어요.',
] as const;
export const S13_SENT = '넘기는 정보: 지번 주소 1개(예: 서울특별시 강남구 압구정동 527)';
export const S13_NOT_SENT =
  '넘기지 않는 정보: 자산, 소득, 대출, 보증금, 활용 방식 등 이 화면에서 입력한 모든 값';
export const S13_RETRY_NOTE = '대시보드가 열리지 않으면 잠시 뒤 다시 시도해 주세요';
export const S13_PINNED_TITLE = '자금 계획에서 고른 단지';
export const S13_MATCH_CHIP = '조건 맞음';
export const S13_PICK_DONG = '동을 고르면 그 동의 단지를 보여 줘요';

export interface S13Row {
  complex_id: string;
  name: string;
  asset_type: AssetType;
  band: string;
  mid_man: number | null;
  grade: string | null;
  matches: boolean;
  place: Place;
  projects: string[];
}

/**
 * 고른 동의 단지 행(순수 함수). 그 동의 모든 단지를 넣고, 지금 구간 추정이 있으면 붙인다.
 * 정렬: 조건 맞음 → 추정 있음 → 이름 순(사실 정렬, 순위 아님).
 */
export function s13Rows(
  input: RegionsInput,
  bjd: string,
  places: PlaceLookup,
  gosi: GosiFile | null,
): S13Row[] {
  const matched = new Set(dongComplexes(input, bjd).map((m) => m.complex_id));
  const est = new Map(
    input.estimates
      .filter((r) => r.area_band === input.band)
      .map((r) => [r.complex_id, r] as const),
  );
  const type: AssetType = input.assetType ?? 'apartment';
  return input.complexes
    .filter((c) => c.bjd_code === bjd)
    .map((c) => {
      const r = est.get(c.complex_id);
      return {
        complex_id: c.complex_id,
        name: c.name,
        asset_type: type,
        band: input.band,
        mid_man: r?.mid_man ?? null,
        grade: r?.grade ?? null,
        matches: matched.has(c.complex_id),
        place: places(c.complex_id),
        projects: complexGosiLines(gosi, c.complex_id).map((g) => `${g.name} · ${g.stage}`),
      };
    })
    .sort(
      (a, b) =>
        Number(b.matches) - Number(a.matches) ||
        Number(b.mid_man !== null) - Number(a.mid_man !== null) ||
        a.name.localeCompare(b.name, 'ko'),
    );
}
