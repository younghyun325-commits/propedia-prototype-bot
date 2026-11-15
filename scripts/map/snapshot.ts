/**
 * P13 지도 스냅샷 순수 함수(scripts/map/export-snapshot.ts가 쓴다, 테스트 가능).
 * - 파일 이름: 원본 id(apt:11680-1 등)를 Windows에서도 쓸 수 있는 이름으로 바꾼다(snapshotSlug, 화면도 같은 함수).
 * - 링크 정리: 이 앱에 없는 원본 경로(/pages/ 쪽 이미지, /docs.html, /api/, /index.html)를 가리키는 값은 null로.
 * - 지오코더 좌표 검사: 문자열에 geocod·getcoord가 있으면 실패(브이월드 지오코더 결과는 저장 금지).
 */
export { snapshotSlug } from '../../src/features/map/infra/snapshotPath';

/** 원본에만 있는 경로(이 앱에서 열 수 없음) */
export const ORIGIN_ONLY_PREFIXES = ['/pages/', '/docs.html', '/api/', '/index.html'] as const;

export interface ScrubStats {
  /** 지운 값의 필드 이름 → 건수 */
  nulled: Record<string, number>;
}

export function isOriginOnlyLink(v: string): boolean {
  return ORIGIN_ONLY_PREFIXES.some((p) => v.startsWith(p));
}

/** 원본 전용 링크를 null로 바꾼 사본. source_url 같은 바깥 주소(http…)는 그대로 둔다. */
export function scrubLinks<T>(value: T, stats: ScrubStats = { nulled: {} }): T {
  const walk = (v: unknown, key: string): unknown => {
    if (typeof v === 'string') {
      if (isOriginOnlyLink(v)) {
        stats.nulled[key] = (stats.nulled[key] ?? 0) + 1;
        return null;
      }
      return v;
    }
    if (Array.isArray(v)) return v.map((x) => walk(x, key));
    if (v && typeof v === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) out[k] = walk(x, k);
      return out;
    }
    return v;
  };
  return walk(value, '') as T;
}

/** 지오코더 흔적(필드 이름·값). 찾으면 경로 목록을 돌려준다 */
export function findGeocoderTraces(value: unknown): string[] {
  const hits: string[] = [];
  const re = /geocod|getcoord/i;
  const walk = (v: unknown, p: string) => {
    if (typeof v === 'string') {
      if (re.test(v)) hits.push(p);
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${p}[${i}]`));
    else if (v && typeof v === 'object')
      for (const [k, x] of Object.entries(v)) {
        if (re.test(k)) hits.push(`${p}.${k}`);
        walk(x, `${p}.${k}`);
      }
  };
  walk(value, '$');
  return hits;
}

/** health 응답에서 키 상태 필드를 뺀다(키가 있는지조차 내보내지 않음) */
export function scrubHealth(h: Record<string, unknown>): Record<string, unknown> {
  const { keys: _k, key_notes: _n, ...rest } = h;
  void _k;
  void _n;
  return rest;
}

/** manifest에서 참고 WMS(서버 프록시가 필요) 레이어를 '준비 중'으로 바꾼다 */
export function adaptManifest<T extends { layers: { id: string; status?: string; note?: string | null }[] }>(
  m: T,
  wmsIds: readonly string[],
): T {
  return {
    ...m,
    layers: m.layers.map((l) =>
      wmsIds.includes(l.id)
        ? { ...l, status: 'pending', note: '실시간 타일이 필요해 다음 업데이트에서 볼 수 있어요' }
        : l,
    ),
  };
}
