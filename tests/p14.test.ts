/**
 * P14 단위 테스트: A-1 폭 기준, A-2 흐림 설정, A-3 PNU·연결 결정, B-3 브라우저 조합(판정·500m·근거·참고 구역·타입), C-1 즐겨찾기·persist migrate.
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  mapAreaViewport,
  mapAreaWidth,
  MAP_MID_MIN,
  MAP_WIDE_MIN,
} from '../src/features/map/ui/useViewport';
import { mapViewport } from '../src/features/map/MapScreen';
import {
  BLUR_OFF,
  DEV_BLUR_KEY,
  parseBlurSetting,
  readDevBlurSetting,
} from '../src/features/map/flags';
import {
  applyPnuOverrides,
  forcedLinks,
  parsePnuOverrides,
  resolvePnuOverrides,
} from '../src/lib/pnuOverrides';
import { joinComplexes } from '../src/features/map/joinComplexes';
import {
  buildRefIndex,
  composeParcelAt,
  distanceBasis,
  evidenceList,
  haversineM,
  nearbyProjects,
  NOTE_NO_ADDR_COORD,
  NOTE_NO_PROJECT_COORD,
  roundHalfEven,
  zonesAt,
  type ParcelContext,
  type ServerParcel,
} from '../src/features/map/parcel/compose';
import type { ParcelAt } from '../src/features/map/api/parcel';
import {
  addFavoriteTo,
  FAVORITE_MEMO_MAX,
  FAVORITES_MAX,
  favoriteKindOf,
  reorderIn,
  removeFavoriteFrom,
  sanitizeFavorites,
  setMemoIn,
  toggleFavoriteIn,
  type Favorite,
} from '../src/store/favorites';
import { ANALYSIS_STORE_VERSION, migrateAnalysisState } from '../src/store/analysis';

const ROOT = path.resolve(__dirname, '..');
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const ctx = JSON.parse(read('public', 'data', 'map', 'parcel-context.json')) as ParcelContext;
const NOW = '2026-11-16T00:00:00.000Z';

describe('P14 A-1 지도 영역 폭 기준', () => {
  it('경계값 1099/1100, 759/760', () => {
    expect([MAP_MID_MIN, MAP_WIDE_MIN]).toEqual([760, 1100]);
    expect(mapAreaViewport(1100)).toBe('wide');
    expect(mapAreaViewport(1099)).toBe('mid');
    expect(mapAreaViewport(760)).toBe('mid');
    expect(mapAreaViewport(759)).toBe('narrow');
    expect(mapViewport(1100)).toBe('wide');
  });
  it('1440px 창 → 지도 1168px wide, 1280px 창 → 1008px mid(사이드바 접으면 1216px wide)', () => {
    expect(mapAreaWidth(1440)).toBe(1168);
    expect(mapAreaViewport(mapAreaWidth(1440))).toBe('wide');
    expect(mapAreaWidth(1280)).toBe(1008);
    expect(mapAreaViewport(mapAreaWidth(1280))).toBe('mid');
    expect(mapAreaViewport(mapAreaWidth(1280, true))).toBe('wide');
    // wide 최소 폭에서 좌측 320 + 인스펙터 400을 빼도 380 남는다
    expect(MAP_WIDE_MIN - 320 - 400).toBe(380);
  });
});

describe('P14 A-2 진짜 흐림 설정', () => {
  const store = (v: string | null) => ({ getItem: (k: string) => (k === DEV_BLUR_KEY ? v : null) });
  it('저장값 → 없으면 환경 변수 → 꺼짐, 세기는 2·4·6만', () => {
    expect(readDevBlurSetting(store(JSON.stringify({ on: true, px: 6 })), false)).toEqual({
      on: true,
      px: 6,
    });
    expect(readDevBlurSetting(store(JSON.stringify({ on: true, px: 9 })), false)).toEqual({
      on: true,
      px: 4,
    });
    expect(readDevBlurSetting(store(null), true)).toEqual({ on: true, px: 4 });
    expect(readDevBlurSetting(store(null), false)).toEqual(BLUR_OFF);
    expect(readDevBlurSetting(store('{bad'), false)).toEqual(BLUR_OFF);
    expect(parseBlurSetting(JSON.stringify({ px: 2 }))).toBeNull();
  });
  it('운영 빌드에서는 늘 꺼짐: 저장값을 읽기 전에 import.meta.env.DEV로 끝난다, /dev/map은 개발 라우트·check:dist 금지어', () => {
    const src = read('src', 'features', 'map', 'flags.ts');
    expect(src).toMatch(
      /export function focusBlurSetting\(\): FocusBlurSetting \{\n {2}if \(!import\.meta\.env\.DEV\) return BLUR_OFF/,
    );
    expect(read('src', 'baseRoutes.tsx')).toMatch(/'\/dev\/map',/); // DS9 P0(D526): 개발 라우트 자리
    const cd = read('scripts', 'check-dist.ts');
    expect(cd).toContain("'/dev/map',");
    expect(cd).toContain(`'${DEV_BLUR_KEY}'`);
  });
});

describe('P14 A-3 단지 PNU·연결 결정', () => {
  const entries = parsePnuOverrides(YAML.parse(read('data-src', 'complex-pnu-overrides.yaml')));
  it('양식: 한양7(pnu) + 같은 PNU 못 고른 4건(link), 모두 decision null → 결과 없음(지금 그대로)', () => {
    expect(entries).toHaveLength(5);
    expect(entries[0]).toMatchObject({
      kind: 'pnu',
      complex_id: 'aptseq:11680-384',
      current_pnu: '1168011000105280000',
      origin_candidate_pnu: '1168011000105270000',
      decision: null,
    });
    expect(entries.filter((e) => e.kind === 'link').map((e) => e.complex_id)).toEqual([
      'kapt:A13528004',
      'kapt:A13580602',
      'kapt:A13583604',
      'kapt:A13589802',
    ]);
    expect(resolvePnuOverrides(entries)).toEqual([]);
    const out = JSON.parse(read('public', 'data', 'gangnam', 'complex-pnu-overrides.json')) as {
      overrides: unknown[];
    };
    expect(out.overrides).toEqual([]);
  });
  it('결정이 있으면 그 값: use_origin → 527, 다른 PNU, keep, 원본 단지 id', () => {
    const e = entries.map((x) => ({ ...x }));
    e[0]!.decision = 'use_origin';
    e[1]!.decision = 'apt:11680-481';
    e[2]!.decision = 'keep';
    const r = resolvePnuOverrides(e);
    expect(r).toEqual([
      { complex_id: 'aptseq:11680-384', pnu: '1168011000105270000' },
      { complex_id: 'kapt:A13528004', originId: 'apt:11680-481' },
      { complex_id: 'kapt:A13580602', originId: null },
    ]);
    const rows = [
      { complex_id: 'aptseq:11680-384', pnu: '1168011000105280000' as string | null },
      { complex_id: 'x', pnu: null },
    ];
    const applied = applyPnuOverrides(rows, r);
    expect(applied[0]!.pnu).toBe('1168011000105270000');
    expect(applied[1]).toBe(rows[1]); // 결정 없으면 그대로
    expect(applyPnuOverrides(rows, [])).toEqual(rows);
    e[0]!.decision = '1168011000105290000';
    expect(resolvePnuOverrides(e)[0]).toEqual({
      complex_id: 'aptseq:11680-384',
      pnu: '1168011000105290000',
    });
  });
  it('형식 오류는 막는다', () => {
    expect(() =>
      parsePnuOverrides([
        {
          kind: 'pnu',
          complex_id: 'a',
          current_pnu: '123',
          origin_candidate_pnu: '1168011000105270000',
          decision: null,
        },
      ]),
    ).toThrow();
    expect(() =>
      parsePnuOverrides([
        {
          kind: 'link',
          complex_id: 'a',
          current_pnu: '1168011000105270000',
          origin_candidates: ['apt:1', 'apt:2'],
          decision: 'apt:3',
        },
      ]),
    ).toThrow();
  });
  it('지도 연결: 결정이 자동 규칙보다 먼저(같은 PNU 후보 둘 → 고른 원본), null이면 지금 그대로(못 고름)', () => {
    const origin = [
      {
        id: 'apt:11680-222',
        apt_seq: '11680-222',
        pnus: ['P'],
        lat: 37.5,
        lon: 127.06,
        bjd_code: '1168010600',
      },
      {
        id: 'apt:11680-481',
        apt_seq: '11680-481',
        pnus: ['P'],
        lat: 37.5,
        lon: 127.061,
        bjd_code: '1168010600',
      },
    ];
    const apts = [
      {
        complex_id: 'kapt:A13528004',
        name: '대치미도맨션',
        bjd_code: '1168010600',
        pnu: 'P',
        apt_seqs: ['11680-222', '11680-481'],
        lat: null,
        lon: null,
      },
    ];
    const auto = joinComplexes(origin, apts, []);
    expect(auto.stats.ambiguous).toBe(1);
    expect(auto.links.size).toBe(0);
    const forced = joinComplexes(
      origin,
      apts,
      [],
      undefined,
      forcedLinks([{ complex_id: 'kapt:A13528004', originId: 'apt:11680-481' }]),
    );
    expect(forced.links.get('kapt:A13528004')).toEqual({
      originId: 'apt:11680-481',
      rule: 'override',
    });
    expect(forced.stats.byRule.override).toBe(1);
  });
});

const server = (p: Partial<ServerParcel>): ServerParcel => ({
  status: 'ok',
  message: null,
  pnu: null,
  jibun_address: null,
  boundary: null,
  centroid: null,
  land: null,
  as_of: '2026-11-16',
  source: '브이월드(국토교통부 공간정보 오픈플랫폼)',
  ...p,
});
const loc = (lat: number, lon: number) => ({
  lat,
  lon,
  source: 'vworld-2d:LP_PA_CBND_BUBUN centroid',
});

describe('P14 B-3 브라우저 조합', () => {
  it('parcel-context: 사업 필지 19개 모두 원본 판정(포함/추정/가능성) 그대로', () => {
    const fc = JSON.parse(read('public', 'data', 'map', 'layers', 'propedia_parcels.geojson')) as {
      features: {
        properties: { pnu: string; project_id: number; inclusion: string; inclusion_label: string };
      }[];
    };
    expect(fc.features).toHaveLength(19); // 고정 의도: map:export 필지 표본 회귀 값 — HARDCODED_COUNTS.md §6
    for (const f of fc.features) {
      const inc = ctx.parcels[f.properties.pnu]?.included_projects.find(
        (p) => p.project_id === f.properties.project_id,
      );
      expect(inc, f.properties.pnu).toBeTruthy();
      expect(inc!.inclusion).toBe(f.properties.inclusion);
      // 지도 레이어 이름표는 '(확인 필요)'가 붙을 수 있다. 필지 조회(원본 parcel-at)는 lookup 이름표를 쓴다
      expect(f.properties.inclusion_label.startsWith(inc!.inclusion_label)).toBe(true);
    }
    expect(Object.keys(ctx.dongs)).toHaveLength(14);
    expect(ctx.projects.map((p) => p.project_id)).toEqual([1, 2]);
  });

  it('판정 문구: 527 = 포함될 수 있음(대표 지번), 528 = 포함된 것으로 보임(지도 대조), 그 밖 = 사업 없음', () => {
    const r527 = composeParcelAt(
      server({ pnu: '1168011000105270000', centroid: loc(37.5292, 127.0434) }),
      ctx,
      [],
      null,
    );
    expect(r527.included_projects[0]).toMatchObject({
      inclusion: 'possible',
      inclusion_label: '포함될 수 있음',
      basis: 'representative_only',
    });
    expect(r527.project_banner[0]).toMatchObject({
      short_name: '한양7차아파트 재건축',
      verified: false,
      review_id: 1,
    });
    expect(r527.land_use_documented).toMatchObject({ value: '제3종일반주거지역' });
    const r528 = composeParcelAt(
      server({ pnu: '1168011000105280000', centroid: loc(37.5291, 127.0441) }),
      ctx,
      [],
      null,
    );
    expect(r528.included_projects[0]).toMatchObject({
      inclusion: 'likely',
      inclusion_label: '포함된 것으로 보임',
    });
    // 사업에 포함된 필지는 같은 사업을 주변·같은 동 목록에 다시 넣지 않는다
    expect(r528.nearby_projects.map((p) => p.project_id)).not.toContain(1);
    expect(r528.dong_projects.map((p) => p.project_id)).not.toContain(1);
    const yeoksam = composeParcelAt(
      server({ pnu: '1168010100108230000', centroid: loc(37.498701, 127.031577) }),
      ctx,
      [],
      null,
    );
    expect(yeoksam.included_projects).toEqual([]);
    expect(yeoksam.project_banner).toEqual([]);
    expect(yeoksam.layer_counts).toEqual({
      city: ctx.dongs['1168010100']!.layer_items.city.length,
      gu: ctx.dongs['1168010100']!.layer_items.gu.length,
      dong: ctx.dongs['1168010100']!.layer_items.dong.length,
      parcel: 0,
    });
    expect(yeoksam.building_note).toBe(ctx.default_building_note);
    expect(yeoksam.as_of).toBe(ctx.as_of);
  });

  it('주변 500m: 거리 경계(500 포함), 반올림 짝수, 기준 문구, 사업 좌표 없음 안내', () => {
    const c = ctx.projects[1]!.center!;
    // 위도 1도 ≈ 111.19km(하버사인 반지름 6371km)
    const dLat = (m: number) => m / ((6371000 * Math.PI) / 180);
    const at = (m: number) => loc(c.lat + dLat(m), c.lon);
    expect(Math.round(haversineM(at(500).lat, c.lon, c.lat, c.lon))).toBe(500);
    expect(
      nearbyProjects(at(499.9), ctx.projects, new Set()).nearby.map((p) => p.project_id),
    ).toContain(2);
    expect(
      nearbyProjects(at(500.2), ctx.projects, new Set()).nearby.map((p) => p.project_id),
    ).not.toContain(2);
    const n = nearbyProjects(at(120), ctx.projects, new Set()).nearby.find(
      (p) => p.project_id === 2,
    )!;
    expect(n).toMatchObject({
      inclusion: 'nearby',
      inclusion_label: '주변에서 진행 중인 사업',
      distance_m: 120,
    });
    expect(n.distance_basis).toBe(
      `사업 중심 좌표 (${c.coord_source}) · 주소 좌표 (vworld-2d:LP_PA_CBND_BUBUN centroid)`,
    );
    expect([
      roundHalfEven(2.5),
      roundHalfEven(3.5),
      roundHalfEven(2.4),
      roundHalfEven(2.6),
    ]).toEqual([2, 4, 2, 3]);
    expect(nearbyProjects(null, ctx.projects, new Set()).note).toBe(NOTE_NO_ADDR_COORD);
    expect(nearbyProjects(at(10), [{ ...ctx.projects[0]!, center: null }], new Set()).note).toBe(
      NOTE_NO_PROJECT_COORD,
    );
    expect(distanceBasis('a', '근사: 인접 필지 123 OSM')).toBe(
      '사업 중심 근사값: 인접 필지 OSM 좌표 (123) · 주소 좌표 (a)',
    );
  });

  it('근거 목록은 (문서·쪽·근거 문장)마다 한 번, 원본 docs 링크 없음', () => {
    const src = {
      doc_id: 'D1',
      short_title: 's',
      published_at: null,
      pdf_page: 4,
      page_label: '4',
      page_image: null,
    };
    const ev = evidenceList(ctx.documents, [
      { source: src, evidence: null, label: 'a' },
      { source: src, evidence: null, label: 'b' },
      { source: src, evidence: 'x', label: 'c' },
      { source: null, evidence: null, label: 'd' },
    ]);
    expect(ev.map((e) => e.label)).toEqual(['a', 'c']);
    expect(ev[0]!.gosi_no).toBe(ctx.documents.D1!.gosi_no);
    expect(ev.every((e) => e.docs_url === null)).toBe(true);
  });

  it('참고 구역: 대청마을 안 점 → 일원동 대청마을 북측구역(참고·비상업)', () => {
    const idx = buildRefIndex(
      (['ref_seoulplan', 'ref_uije'] as const).map((name) => ({
        name,
        fc: JSON.parse(read('public', 'data', 'map', 'layers', `${name}.geojson`)),
      })),
    );
    const z = zonesAt(idx, 37.493922, 127.084139);
    expect(z.map((x) => x.name)).toContain('일원동 대청마을 북측구역');
    expect(z.every((x) => x.badge === '참고·비상업' && x.source && x.license)).toBe(true);
    expect(zonesAt(idx, 37.6, 126.95)).toEqual([]);
  });

  it('실패·밖 응답은 원본처럼 빈 조합, 조합 결과는 원본 ParcelAt 타입', () => {
    const r = composeParcelAt(
      server({
        status: 'outside',
        message: '강남구 밖입니다. 프리토타입은 강남구 필지만 조회합니다',
      }),
      ctx,
      [],
      null,
    );
    expect(r).toMatchObject({
      status: 'outside',
      layer_counts: null,
      land: null,
      included_projects: [],
      evidence: [],
    });
    expectTypeOf(composeParcelAt).returns.toMatchTypeOf<ParcelAt>();
    const ok: ParcelAt = composeParcelAt(server({ pnu: '1168010100108230000' }), ctx, [], null);
    expect(ok.status).toBe('ok');
  });
});

describe('P14 C-1 즐겨찾기', () => {
  const add = (list: Favorite[], id: string, band?: string) =>
    addFavoriteTo(
      list,
      {
        kind: favoriteKindOf(id),
        id,
        bjd_code: '1168011000',
        ...(band ? { area_band: band } : {}),
      },
      NOW,
    );
  it('추가·삭제·토글, 같은 단지는 하나(평형대만 마지막 값)', () => {
    let { list, result } = add([], 'kapt:A1', '30');
    expect(result).toBe('added');
    expect(list[0]).toMatchObject({
      key: 'complex:kapt:A1',
      kind: 'complex',
      area_band: '30',
      order: 0,
      added_at: NOW,
    });
    ({ list, result } = add(list, 'kapt:A1', '40+'));
    expect(result).toBe('updated');
    expect(list).toHaveLength(1);
    expect(list[0]!.area_band).toBe('40+');
    ({ list } = add(list, 'OF-1168010100-abcdef12', 'O2'));
    expect(list[1]!.kind).toBe('officetel');
    list = removeFavoriteFrom(list, 'complex:kapt:A1');
    expect(list.map((f) => [f.key, f.order])).toEqual([['officetel:OF-1168010100-abcdef12', 0]]);
    const t1 = toggleFavoriteIn(
      list,
      { kind: 'parcel', id: '1168011000105270000', bjd_code: '1168011000' },
      NOW,
    );
    expect(t1.result).toBe('added');
    const t2 = toggleFavoriteIn(
      t1.list,
      { kind: 'parcel', id: '1168011000105270000', bjd_code: '1168011000' },
      NOW,
    );
    expect(t2.result).toBe('removed');
  });
  it('30개 제한', () => {
    let list: Favorite[] = [];
    for (let i = 0; i < FAVORITES_MAX; i++) list = add(list, `kapt:A${i}`).list;
    expect(list).toHaveLength(30);
    const r = add(list, 'kapt:B');
    expect(r.result).toBe('full');
    expect(r.list).toHaveLength(30);
    expect(
      toggleFavoriteIn(list, { kind: 'complex', id: 'kapt:B', bjd_code: 'x' }, NOW).result,
    ).toBe('full');
    expect(add(list, 'kapt:A3', '20').result).toBe('updated'); // 이미 있는 단지는 평형대 갱신
  });
  it('메모 200자, 빈 메모는 지움, 순서 바꾸기(위/아래, 끝에서는 그대로)', () => {
    let list = add(add(add([], 'a').list, 'b').list, 'c').list;
    list = setMemoIn(list, 'complex:a', 'ㄱ'.repeat(250));
    expect([...list[0]!.memo!]).toHaveLength(FAVORITE_MEMO_MAX);
    list = setMemoIn(list, 'complex:a', '  ');
    expect(list[0]).not.toHaveProperty('memo');
    list = reorderIn(list, 'complex:c', -1);
    expect(list.map((f) => f.id)).toEqual(['a', 'c', 'b']);
    expect(list.map((f) => f.order)).toEqual([0, 1, 2]);
    expect(reorderIn(list, 'complex:a', -1).map((f) => f.id)).toEqual(['a', 'c', 'b']);
    expect(reorderIn(list, 'complex:b', 1).map((f) => f.id)).toEqual(['a', 'c', 'b']);
  });
  it('persist v5 migrate: v4에는 favorites가 없으면 빈 배열, 이상한 값은 버림', () => {
    expect(ANALYSIS_STORE_VERSION).toBe(19); // A09a-2 v19(확인 요청 임시 저장)
    const v4 = {
      listing: { assetTypes: ['apartment'], use: 'live' },
      map: { bjd: '1168011000' },
      recent: [],
      nav: {},
    };
    const s = migrateAnalysisState(v4, 4) as { favorites: unknown; map: unknown };
    expect(s.favorites).toEqual([]);
    expect(s.map).toEqual({ bjd: '1168011000' });
    expect(
      (
        migrateAnalysisState({ ...v4, regions: { mapBjd: '1168011400' } }, 3) as {
          favorites: unknown;
        }
      ).favorites,
    ).toEqual([]);
    expect(
      sanitizeFavorites([
        { kind: 'x' },
        { kind: 'complex', id: 'a', bjd_code: 'b', order: 5 },
        { kind: 'complex', id: 'a', bjd_code: 'b' },
      ]),
    ).toEqual([
      { key: 'complex:a', kind: 'complex', id: 'a', bjd_code: 'b', added_at: '', order: 0 },
    ]);
  });
});
