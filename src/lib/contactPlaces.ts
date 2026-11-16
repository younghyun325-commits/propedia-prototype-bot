/**
 * P18 S15~S17이 같이 쓰는 즐겨찾기 장소(이름·동·평형대·PNU 목록·위치). 순수 함수.
 * 위치는 S13 지도와 같은 규칙(joinComplexes: 원본 단지 대표점 → GIS 건물 중심점), PNU 목록은
 * 이 앱 대표 PNU(사람 결정 반영) + 연결된 원본 지도 단지의 신고 지번 PNU. 필지 즐겨찾기는 그 PNU 하나(위치 없음).
 */
import { joinComplexes, officetelCoords, type OriginApt } from '../features/map/joinComplexes';
import { applyPnuOverrides, forcedLinks } from './pnuOverrides';
import { officetelDisplayName } from './officetelNotes';
import { anyBandLabel } from '../engine/areaBand';
import type { Favorite } from '../store/favorites';
import type { BrokerPlace } from '../engine/brokersNear';
import type { ComplexesFile, OfficetelsFile } from '../data/gangnam';
import type { OfficetelComplexesFile } from '../data/officetel';
import type { PnuOverridesFile } from '../data/loadGangnam';

export interface FavoritePlace extends BrokerPlace {
  key: string;
  kind: Favorite['kind'];
  id: string;
  name: string;
  dongName: string | null;
  band: string | null;
  bandLabel: string | null;
}

export const FAV_KIND_TEXT: Record<Favorite['kind'], string> = {
  complex: '아파트',
  officetel: '오피스텔',
  parcel: '필지',
};

export function favoritePlaces(args: {
  favorites: readonly Favorite[];
  origin: readonly OriginApt[];
  complexes: ComplexesFile | null;
  oComplexes: OfficetelComplexesFile | null;
  oBuildings: OfficetelsFile | null;
  overrides: PnuOverridesFile['overrides'];
  /** 법정동 코드 → 이름 */
  dongNames: ReadonlyMap<string, string>;
}): FavoritePlace[] {
  const { favorites, origin, complexes, oComplexes, oBuildings, overrides, dongNames } = args;
  const apts = applyPnuOverrides(
    (complexes?.complexes ?? []).map((c) => ({
      complex_id: c.complex_id,
      name: c.name,
      bjd_code: c.bjd_code,
      pnu: c.pnu,
      apt_seqs: c.apt_seqs,
      lat: c.lat,
      lon: c.lon,
    })),
    overrides,
  );
  const offi =
    oComplexes && oBuildings
      ? officetelCoords(
          oComplexes.complexes.map((o) => ({
            officetel_id: o.officetel_id,
            name: officetelDisplayName(o),
            bjd_code: o.bjd_code,
            pnu: o.pnu ?? null,
          })),
          oBuildings.buildings,
        )
      : [];
  const join = joinComplexes(origin, apts, offi, () => 'other', forcedLinks(overrides));
  const pointById = new Map(join.points.map((p) => [p.complexId, p]));
  const originById = new Map(origin.map((o) => [o.id, o]));
  const appPnu = new Map<string, string | null>([
    ...apts.map((a) => [a.complex_id, a.pnu] as const),
    ...offi.map((o) => [o.officetel_id, o.pnu] as const),
  ]);
  const names = new Map<string, string>([
    ...apts.map((a) => [a.complex_id, a.name] as const),
    ...offi.map((o) => [o.officetel_id, o.name] as const),
  ]);
  return [...favorites]
    .sort((a, b) => a.order - b.order)
    .map((f): FavoritePlace => {
      const dongName = dongNames.get(f.bjd_code) ?? null;
      if (f.kind === 'parcel') {
        const m = /^\d{10}([12])(\d{4})(\d{4})$/.exec(f.id);
        const jibun = m
          ? `${m[1] === '2' ? '산' : ''}${Number(m[2])}${Number(m[3]) ? `-${Number(m[3])}` : ''}`
          : f.id;
        return {
          key: f.key,
          kind: f.kind,
          id: f.id,
          name: `${dongName ?? ''} ${jibun}`.trim(),
          dongName,
          band: null,
          bandLabel: null,
          bjd_code: f.bjd_code,
          pnus: [f.id],
          lon: null,
          lat: null,
        };
      }
      const p = pointById.get(f.id);
      const link = join.links.get(f.id);
      const pnus = new Set<string>();
      const own = appPnu.get(f.id);
      if (own) pnus.add(own);
      if (link) for (const x of originById.get(link.originId)?.pnus ?? []) pnus.add(x);
      return {
        key: f.key,
        kind: f.kind,
        id: f.id,
        name: names.get(f.id) ?? f.id,
        dongName,
        band: f.area_band ?? null,
        bandLabel: f.area_band ? anyBandLabel(f.area_band as never) : null,
        bjd_code: f.bjd_code,
        pnus: [...pnus],
        lon: p?.lon ?? null,
        lat: p?.lat ?? null,
      };
    });
}
