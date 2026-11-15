/**
 * P13 지도 정적 스냅샷 경로(public/data/map/). 원본 지도는 FastAPI(/api/v1/...)를 불렀지만, 이 앱은 서버가 없어
 * map:export가 오늘 기준으로 받아 둔 JSON을 읽는다. 스크립트(scripts/map/export-snapshot.ts)와 화면이 이 파일을 같이 쓴다.
 */
export const MAP_DATA = '/data/map';

/** 원본 id(apt:11680-1, D10 등) → 파일 이름. ':'는 Windows 파일 이름에 못 쓰므로 '__'로, 그 밖의 문자는 그대로(id 형식이 [A-Za-z0-9:._-]) */
export function snapshotSlug(id: string): string {
  if (!/^[A-Za-z0-9:._-]{1,64}$/.test(id)) throw new Error(`쓸 수 없는 id: ${id}`);
  return id.replaceAll(':', '__');
}

export type FeatureKindPath = 'project' | 'regulation' | 'apartment';

export const snapshotPaths = {
  manifest: `${MAP_DATA}/manifest.json`,
  notices: `${MAP_DATA}/notices.json`,
  projects: `${MAP_DATA}/projects.json`,
  feed: `${MAP_DATA}/feed.json`,
  health: `${MAP_DATA}/health.json`,
  snapshot: `${MAP_DATA}/SNAPSHOT.json`,
  /** P14 필지 조회 조합 자료(법정동별 고시 층·사업 필지 판정·사업 중심점·건축물 빌드 캐시) */
  parcelContext: `${MAP_DATA}/parcel-context.json`,
  feature: (kind: FeatureKindPath, id: string) => `${MAP_DATA}/feature/${kind}/${snapshotSlug(id)}.json`,
  /** 단지 실거래(면적대별 묶음 하나) */
  apartment: (id: string) => `${MAP_DATA}/apartments/${snapshotSlug(id)}.json`,
  base: (file: string) => `${MAP_DATA}/base/${file}`,
  layer: (file: string) => `${MAP_DATA}/layers/${file}`,
} as const;
