/**
 * P13 순수 함수·파일 검사: S13 주소(bjd만), 지도 URL 키, store v3 → v4, 스냅샷 파일(SNAPSHOT·링크·지오코더·키),
 * 원본 TopBar·타임라인을 옮기지 않음, check:dist 새 검사.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { bjdFromSearch, s13Url } from '../src/lib/s13Model';
import {
  APP_URL_KEYS,
  S13_URL_KEYS,
  defaultUrlState,
  mergeAppSearch,
  parseAppUrl,
  toAppSearch,
} from '../src/features/map/state/url';
import { migrateAnalysisState, ANALYSIS_STORE_VERSION } from '../src/store/analysis';
import { checkDist } from '../scripts/check-dist';
import {
  findGeocoderTraces,
  isOriginOnlyLink,
  scrubHealth,
  scrubLinks,
} from '../scripts/map/snapshot';
import { snapshotPaths, snapshotSlug } from '../src/features/map/infra/snapshotPath';
import { mapConfigBody } from '../scripts/map/mapConfig';

const ROOT = path.resolve(__dirname, '..');
const MAP = path.join(ROOT, 'public', 'data', 'map');

describe('P13 D-2 S13 주소', () => {
  it('S12 동 행 → S13: 쿼리는 bjd 하나뿐', () => {
    const u = new URL(s13Url({ bjd: '1168011000' }), 'http://localhost');
    expect(u.pathname).toBe('/analyze/map');
    expect([...u.searchParams.keys()]).toEqual(['bjd']);
    expect(u.searchParams.get('bjd')).toBe('1168011000');
  });
  it('단지에서 오면 bjd + sel=cx:{id}, 형식이 틀리면 넣지 않는다', () => {
    expect(s13Url({ bjd: '1168011000', complexId: 'kapt:A10019854' })).toBe(
      '/analyze/map?bjd=1168011000&sel=cx:kapt:A10019854',
    );
    expect(s13Url({ bjd: '압구정', complexId: '<x>' })).toBe('/analyze/map');
    expect(bjdFromSearch('?bjd=1168011000&x=1')).toBe('1168011000');
    expect(bjdFromSearch('?bjd=123')).toBeNull();
  });
});

describe('P13 D-2 지도 URL 키', () => {
  it('허용 키는 bjd·sel·c·z·layers·base (+ P35 보기 v, P37 fv, P39 범위 d, P40 내 조건 패널 cp, P41 내 AI로 채우기 시트 ai)', () => {
    expect([...S13_URL_KEYS]).toEqual(['bjd', 'd', 'cp', 'ai', 'layers', 'base', 'sel', 'c', 'z', 'v', 'fv']);
  });
  it('원본의 다른 키(op·ov·tab·poi·route·r·t)는 읽지도 쓰지도 않는다', () => {
    const s = parseAppUrl(
      '?op=projects:80&ov=1&tab=status&poi=cafe&route=100100025&r=127.02760,37.49790,250&t=2026-05-01&sel=project:1&base=satellite',
    );
    expect(s.overlap).toBe(false);
    expect(s.leftTab).toBe('layers');
    expect(s.route).toBeNull();
    expect(s.radius).toBeNull();
    expect(s.asOf).toBeNull();
    expect(s.selected).toEqual({ kind: 'project', id: '1' });
    const q = new URLSearchParams(
      toAppSearch({
        ...s,
        overlap: true,
        route: '1',
        asOf: '2026-01-01',
        camera: { lon: 127.05, lat: 37.5, zoom: 13 },
      }),
    );
    for (const k of q.keys()) expect(APP_URL_KEYS as readonly string[]).toContain(k);
    expect(q.get('c')).toBe('127.05000,37.50000');
  });
  it('mergeAppSearch: bjd는 두고 다른 키(사용자 값 포함)는 지운다', () => {
    expect(mergeAppSearch('?bjd=1168011000&cash=987654&op=projects:80', 'sel=apt:11680-1')).toBe(
      '?bjd=1168011000&sel=apt:11680-1',
    );
    expect(mergeAppSearch('?cash=1', toAppSearch(defaultUrlState()))).toBe('');
  });
});

describe('P13 store v3 → v4', () => {
  it('regions.mapBjd → map.bjd(지금 상태·최근 분석)', () => {
    expect(ANALYSIS_STORE_VERSION).toBe(19); // A09a-2 v19(확인 요청 임시 저장)
    const v3 = {
      listing: { assetTypes: ['apartment'], use: 'live' },
      regions: { band: '30', mapBjd: '1168011000' },
      recent: [
        { id: 'a', label: 'x', savedAt: 1, sections: { regions: { mapBjd: '1168011400' } } },
      ],
      nav: { returnTo: 'S12' },
    };
    const s = migrateAnalysisState(v3, 3) as Record<string, Record<string, unknown>>;
    expect(s.map).toEqual({ bjd: '1168011000' });
    expect(s.regions).toEqual({ band: '30' });
    const r = (s.recent as unknown as { sections: Record<string, unknown> }[])[0]!;
    expect(r.sections.map).toEqual({ bjd: '1168011400' });
    expect(s.nav).toEqual({ returnTo: 'S12' });
  });
});

describe('P13 C-2 스냅샷 파일', () => {
  const snap = JSON.parse(fs.readFileSync(path.join(MAP, 'SNAPSHOT.json'), 'utf8')) as {
    origin: { commit: string };
    as_of: string;
    files: { file: string; sha256: string; bytes: number }[];
    excluded: { path: string; reason: string }[];
  };
  it('SNAPSHOT: 원본 커밋·기준일·파일별 sha256·제외 사유', () => {
    expect(snap.origin.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(snap.as_of).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(snap.files.length).toBeGreaterThan(1000);
    for (const f of snap.files.slice(0, 50)) expect(f.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(snap.excluded.some((e) => e.path.includes('api/v1/map/config'))).toBe(true);
    expect(snap.files.some((f) => /config|timeline/.test(f.file))).toBe(false);
  });
  it('파일 내용이 SNAPSHOT sha256과 같다(표본)', async () => {
    const crypto = await import('node:crypto');
    for (const f of snap.files.filter((_, i) => i % 97 === 0)) {
      const buf = fs.readFileSync(path.join(MAP, ...f.file.split('/')));
      expect(crypto.createHash('sha256').update(buf).digest('hex')).toBe(f.sha256);
    }
  });
  it('원본 전용 링크(/pages/·/docs.html·/api/)·지오코더 흔적·키 상태가 없다', () => {
    const walk = (d: string): string[] =>
      fs
        .readdirSync(d, { withFileTypes: true })
        .flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    let n = 0;
    for (const f of walk(MAP).filter((x) => x.endsWith('.json') || x.endsWith('.geojson'))) {
      const t = fs.readFileSync(f, 'utf8');
      expect(t, f).not.toMatch(/"\/pages\/|"\/docs\.html|"\/api\/v1/);
      if (!f.endsWith('SNAPSHOT.json')) expect(findGeocoderTraces(JSON.parse(t)), f).toEqual([]);
      n++;
    }
    expect(n).toBeGreaterThan(1000);
    const health = JSON.parse(fs.readFileSync(path.join(MAP, 'health.json'), 'utf8')) as Record<
      string,
      unknown
    >;
    expect(health).not.toHaveProperty('keys');
    expect(health).not.toHaveProperty('key_notes');
  });
  it('scrubLinks·scrubHealth·snapshotSlug', () => {
    const st = { nulled: {} as Record<string, number> };
    expect(
      scrubLinks(
        {
          a: { page_image: '/pages/D1/p001.jpg', source_url: 'https://x.go.kr/' },
          b: ['/docs.html?doc=D1'],
        },
        st,
      ),
    ).toEqual({
      a: { page_image: null, source_url: 'https://x.go.kr/' },
      b: [null],
    });
    expect(st.nulled).toEqual({ page_image: 1, b: 1 });
    expect(isOriginOnlyLink('/api/v1/map/wms/x')).toBe(true);
    expect(scrubHealth({ status: 'ok', keys: { vworld: '있음' }, key_notes: [] })).toEqual({
      status: 'ok',
    });
    expect(snapshotSlug('apt:11680-1')).toBe('apt__11680-1');
    expect(snapshotPaths.feature('apartment', 'apt:11680-1')).toBe(
      '/data/map/feature/apartment/apt__11680-1.json',
    );
    expect(() => snapshotSlug('../x')).toThrow();
    expect(findGeocoderTraces({ coord_source: 'vworld geocoder' })).toEqual(['$.coord_source']);
  });
});

describe('P13 원본 TopBar·타임라인·명령 팔레트를 옮기지 않았다', () => {
  it('src/features/map에 app/TopBar·timeline·CommandPalette·ShortcutsModal이 없고, 어디서도 import하지 않는다', () => {
    const dir = path.join(ROOT, 'src', 'features', 'map');
    const walk = (d: string): string[] =>
      fs
        .readdirSync(d, { withFileTypes: true })
        .flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    const files = walk(dir);
    expect(
      files.some((f) => /TopBar|Timeline|CommandPalette|ShortcutsModal/.test(path.basename(f))),
    ).toBe(false);
    for (const f of walk(path.join(ROOT, 'src')).filter((x) => /\.(ts|tsx)$/.test(x)))
      expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(
        /from '[^']*(app\/TopBar|timeline\/Timeline|search\/CommandPalette)'/,
      );
  });
});

describe('P13 D-6 배경 지도 키', () => {
  it('미들웨어 응답 형식은 원본과 같고, 키가 없으면 null', () => {
    expect(mapConfigBody(undefined)).toEqual({ basemap: { key: null, configured: false } });
    expect(mapConfigBody('  ')).toEqual({ basemap: { key: null, configured: false } });
    expect(mapConfigBody('abc')).toEqual({ basemap: { key: 'abc', configured: true } });
  });
  it('브라우저 코드(src)에 VWORLD_WMTS_KEY·VITE_VWORLD 키 이름이 없다', () => {
    const walk = (d: string): string[] =>
      fs
        .readdirSync(d, { withFileTypes: true })
        .flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    for (const f of walk(path.join(ROOT, 'src')).filter(
      (x) => /\.(ts|tsx)$/.test(x) && !/\.test\./.test(x),
    ))
      expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/VWORLD_WMTS_KEY|VITE_VWORLD/);
  });
});

describe('P13 check:dist 새 검사', () => {
  const mk = (files: Record<string, string>) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'p13dist-'));
    for (const [k, v] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(d, k)), { recursive: true });
      fs.writeFileSync(path.join(d, k), v);
    }
    return d;
  };
  it('vendor 코드·원본 쪽 이미지 경로·배경 키 미들웨어가 있으면 실패, 깨끗하면 통과', () => {
    const why = (files: Record<string, string>) =>
      checkDist(mk(files))
        .map((h) => h.why)
        .join(' | ');
    expect(
      checkDist(mk({ 'index.html': '<html></html>', 'assets/a.js': 'console.log(1)' })),
    ).toEqual([]);
    expect(
      why({ 'index.html': '', 'assets/a.js': '/* vendor/map-origin/src/app/App.tsx */' }),
    ).toMatch(/vendor/);
    expect(why({ 'index.html': '', 'assets/a.js': 'data-testid="legacy-lookup"' })).toMatch(
      /TopBar/,
    );
    expect(why({ 'index.html': '', 'assets/a.js': 'x="/pages/D1/p001.jpg"' })).toMatch(/\/pages\//);
    expect(why({ 'index.html': '', 'pages/D1/p001.jpg': 'x' })).toMatch(/원문 쪽 이미지/);
    expect(why({ 'index.html': '', 'assets/a.js': 'propedia-map-config-middleware' })).toMatch(
      /미들웨어/,
    );
    expect(why({ 'index.html': '', 'assets/a.js': 'VWORLD_WMTS_KEY' })).toMatch(/키 이름/);
    expect(why({ 'index.html': '', 'assets/a.js': 'fetch("/api/v1/map/parcel-at")' })).toMatch(
      /서버 경로/,
    );
  });
});
