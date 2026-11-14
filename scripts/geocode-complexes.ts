/**
 * 단지·오피스텔 주소 → 좌표(브이월드 지오코더)
 *   npm run geocode:complexes
 *
 * - 키: .env.local VWORLD_API_KEY. 브이월드는 국내 IP에서만 응답하므로 이 스크립트는 개발자 PC에서 돌린다.
 * - 아파트: 도로명 주소 → 실패하면 지번 주소. 오피스텔: 지번 주소(실거래에 도로명이 없다).
 * - 결과를 data-src/derived/geocode-cache.json에 캐시한다. 다시 돌리면 성공하지 못한 주소만 다시 묻는다.
 * - 키·등록 도메인 문제로 거절되면 멈추고 보고한다(캐시는 그때까지 받은 것만 저장).
 * - 좌표가 강남구 경계 박스 밖이면 의심 목록에 넣는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { getSecret } from './lib/env';
import { fetchJson } from './lib/http';
import {
  VWORLD_GEOCODE_SOURCE,
  VWORLD_GEOCODE_URL,
  VworldKeyError,
  outsideGangnam,
  parseGeocode,
  type GeoType,
  type GeocodeResult,
} from './gangnam/vworld';
import {
  P,
  derivedFile,
  readBjdYaml,
  readJsonIfExists,
  relPath,
  writeJsonAtomic,
} from './gangnam/common';
import type { ComplexesKaptFile } from './fetch-complexes';
import type { OfficetelIndexFile } from './match-complexes';

export const GEOCODE_CACHE = derivedFile('geocode-cache.json');
export const GEOCODE_RESULT = derivedFile('geocode.json');

export interface CacheEntry extends GeocodeResult {
  type: GeoType;
  fetched_at: string;
}
export interface GeocodeCache {
  generated_at: string;
  source: typeof VWORLD_GEOCODE_SOURCE;
  /** "ROAD|주소" → 결과 */
  entries: Record<string, CacheEntry>;
}

export interface GeoTarget {
  id: string;
  name: string;
  /** 시도할 주소(순서대로) */
  tries: { type: GeoType; address: string }[];
}

export interface GeocodeOut {
  id: string;
  name: string;
  status: 'ok' | 'not_found' | 'error' | 'pending';
  lat: number | null;
  lon: number | null;
  type: GeoType | null;
  address: string | null;
  suspect: string | null;
}

export interface GeocodeResultFile {
  generated_at: string;
  sources: { title: string; url: string; fetched_at: string }[];
  results: GeocodeOut[];
}

export const cacheKey = (type: GeoType, address: string) => `${type}|${address}`;

/** 캐시만으로 대상의 결과를 정한다(없으면 pending) */
export function resolveTarget(t: GeoTarget, cache: Record<string, CacheEntry>): GeocodeOut {
  let last: CacheEntry | null = null;
  for (const tr of t.tries) {
    const c = cache[cacheKey(tr.type, tr.address)];
    if (!c) {
      return {
        id: t.id,
        name: t.name,
        status: 'pending',
        lat: null,
        lon: null,
        type: null,
        address: null,
        suspect: null,
      };
    }
    last = c;
    if (c.status === 'ok') {
      const out = outsideGangnam(c.lat, c.lon);
      return {
        id: t.id,
        name: t.name,
        status: 'ok',
        lat: c.lat,
        lon: c.lon,
        type: tr.type,
        address: tr.address,
        suspect: out ? '강남구 경계 박스 밖' : null,
      };
    }
  }
  return {
    id: t.id,
    name: t.name,
    status: last?.status === 'error' ? 'error' : 'not_found',
    lat: null,
    lon: null,
    type: null,
    address: t.tries[t.tries.length - 1]?.address ?? null,
    suspect: '좌표를 찾지 못함',
  };
}

export function targetsFrom(
  kapt: ComplexesKaptFile | null,
  offi: OfficetelIndexFile | null,
  bjdName: Map<string, string>,
): GeoTarget[] {
  const out: GeoTarget[] = [];
  for (const c of kapt?.complexes ?? []) {
    const tries: GeoTarget['tries'] = [];
    if (c.road_address) tries.push({ type: 'ROAD', address: c.road_address });
    if (c.jibun_address) tries.push({ type: 'PARCEL', address: c.jibun_address });
    if (tries.length) out.push({ id: `kapt:${c.kapt_code}`, name: c.name, tries });
  }
  for (const b of offi?.buildings ?? []) {
    const dong = bjdName.get(b.bjd_code);
    if (!dong) continue;
    out.push({
      id: b.building_id,
      name: b.name,
      tries: [{ type: 'PARCEL', address: `서울특별시 강남구 ${dong} ${b.jibun}` }],
    });
  }
  return out;
}

async function main() {
  const key = getSecret('VWORLD_API_KEY');
  if (!key) {
    console.error('VWORLD_API_KEY가 없어요. 좌표 단계를 건너뜁니다');
    process.exit(1);
  }
  const kapt = readJsonIfExists<ComplexesKaptFile>(derivedFile('complexes-kapt.json'));
  const offi = readJsonIfExists<OfficetelIndexFile>(derivedFile('officetel-index.json'));
  if (!kapt && !offi) {
    console.error(
      'complexes-kapt.json·officetel-index.json이 없어요. fetch:complexes·match:complexes를 먼저 실행하세요',
    );
    process.exit(1);
  }
  const bjdName = new Map(readBjdYaml().map((b) => [b.code, b.name]));
  const targets = targetsFrom(kapt, offi, bjdName);
  const cache: GeocodeCache = readJsonIfExists<GeocodeCache>(GEOCODE_CACHE) ?? {
    generated_at: new Date().toISOString(),
    source: VWORLD_GEOCODE_SOURCE,
    entries: {},
  };
  const rawDir = path.join(P.rawVworld, 'geocode');
  fs.mkdirSync(rawDir, { recursive: true });

  let calls = 0;
  let stopped: string | null = null;
  outer: for (const t of targets) {
    for (const tr of t.tries) {
      const k = cacheKey(tr.type, tr.address);
      const prev = cache.entries[k];
      if (prev?.status === 'ok') break; // 이 대상은 끝
      if (prev && prev.status === 'not_found' && tr !== t.tries[t.tries.length - 1]) continue;
      const url =
        `${VWORLD_GEOCODE_URL}?service=address&request=getCoord&version=2.0&crs=epsg:4326` +
        `&type=${tr.type}&refine=true&simple=false&format=json&address=${encodeURIComponent(tr.address)}` +
        `&key=${encodeURIComponent(key)}`;
      let json: unknown;
      try {
        json = await fetchJson(url, { label: `지오코딩 ${t.id}`, secrets: [key], backoffMs: 1000 });
      } catch (e) {
        cache.entries[k] = {
          status: 'error',
          lat: null,
          lon: null,
          refined: null,
          error: e instanceof Error ? e.message : String(e),
          type: tr.type,
          fetched_at: new Date().toISOString(),
        };
        continue;
      }
      calls++;
      const h = crypto.createHash('sha1').update(k).digest('hex').slice(0, 16);
      fs.writeFileSync(
        path.join(rawDir, `${h}.json`),
        JSON.stringify({ request: k, response: json }),
      );
      let r: GeocodeResult;
      try {
        r = parseGeocode(json);
      } catch (e) {
        if (e instanceof VworldKeyError) {
          stopped = e.message;
          break outer;
        }
        throw e;
      }
      cache.entries[k] = { ...r, type: tr.type, fetched_at: new Date().toISOString() };
      if (r.status === 'ok') break;
    }
  }
  cache.generated_at = new Date().toISOString();
  const results = targets.map((t) => resolveTarget(t, cache.entries));
  const out: GeocodeResultFile = {
    generated_at: cache.generated_at,
    sources: [{ ...VWORLD_GEOCODE_SOURCE, fetched_at: cache.generated_at }],
    results,
  };
  writeJsonAtomic(
    [
      { file: GEOCODE_CACHE, data: cache, pretty: true },
      { file: GEOCODE_RESULT, data: out, pretty: true },
    ],
    () => [],
  );
  const ok = (pfx: string) =>
    results.filter((r) => r.id.startsWith(pfx) && r.status === 'ok').length;
  const all = (pfx: string) => results.filter((r) => r.id.startsWith(pfx)).length;
  console.log(`브이월드 호출 ${calls}회 (캐시 ${Object.keys(cache.entries).length}개)`);
  console.log(
    `좌표: 아파트 ${ok('kapt:')}/${all('kapt:')}, 오피스텔 ${ok('offi:')}/${all('offi:')}`,
  );
  const suspects = results.filter((r) => r.suspect);
  console.log(`의심 ${suspects.length}개`);
  for (const s of suspects.slice(0, 15))
    console.log(
      `  ${s.id} ${s.name}: ${s.suspect} ${s.lat ?? ''},${s.lon ?? ''} ${s.address ?? ''}`,
    );
  console.log(`→ ${relPath(GEOCODE_RESULT)}`);
  if (stopped) {
    console.error(`멈춤: ${stopped}. 키의 등록 도메인·서비스 신청 상태를 확인하세요`);
    process.exit(1);
  }
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
