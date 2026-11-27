/**
 * P42f A-4 배경 지도: 키가 비면 브이월드 주소를 만들지 않고, 타일이 연속 5번 실패하면 안내를 한 번(닫으면 이 세션에서 다시 안 뜸).
 */
import { describe, expect, it } from 'vitest';
import {
  BASEMAP_CONSOLE_TEXT,
  BASEMAP_FAIL_THRESHOLD,
  BASEMAP_NOTICE_SESSION_KEY,
  BASEMAP_NOTICE_TEXT,
  basemapTileSources,
  createBasemapTracker,
  isBasemapSource,
} from '../src/features/map/map/basemapStatus';

const FAKE_KEY = 'FAKE-TEST-KEY-0000';

const memSession = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};
const quiet = () => {
  const lines: string[] = [];
  return { log: (l: string) => void lines.push(l), lines };
};

describe('P42f 배경 지도 타일 주소', () => {
  it('키가 비면 브이월드 주소를 만들지 않는다', () => {
    for (const k of ['', '   ', null, undefined]) {
      expect(basemapTileSources(k, 'gray')).toEqual([]);
      expect(basemapTileSources(k, 'hybrid')).toEqual([]);
    }
  });

  it('키가 있으면 주소에 키가 들어간다', () => {
    const s = basemapTileSources(FAKE_KEY, 'hybrid');
    expect(s.map((x) => x.id)).toEqual(['basemap-hybrid-0', 'basemap-hybrid-1']);
    for (const x of s) {
      expect(x.url.startsWith('https://api.vworld.kr/req/wmts/1.0.0/')).toBe(true);
      expect(x.url).toContain(`/${FAKE_KEY}/`);
      expect(x.url).not.toContain('//Base');
    }
    expect(basemapTileSources(`  ${FAKE_KEY} `, 'gray')[0]!.url).toContain(`/${FAKE_KEY}/white/`);
  });

  it('배경 소스 이름', () => {
    expect(isBasemapSource('basemap-gray-0')).toBe(true);
    expect(isBasemapSource('bjd')).toBe(false);
    expect(isBasemapSource(undefined)).toBe(false);
  });
});

describe('P42f 배경 지도 실패 안내', () => {
  it(`실패 ${BASEMAP_FAIL_THRESHOLD - 1}번은 안내 없음, ${BASEMAP_FAIL_THRESHOLD}번이면 안내`, () => {
    const q = quiet();
    const t = createBasemapTracker({ session: memSession(), log: q.log });
    for (let i = 0; i < BASEMAP_FAIL_THRESHOLD - 1; i++) expect(t.failure()).toBeNull();
    expect(t.notice).toBeNull();
    expect(t.failure()).toBe('tile_failed');
    expect(t.notice).toBe('tile_failed');
    expect(q.lines).toEqual([BASEMAP_CONSOLE_TEXT.tile_failed]);
  });

  it('성공하면 연속 실패 수가 0으로', () => {
    const t = createBasemapTracker({ session: memSession(), log: () => undefined });
    for (let i = 0; i < BASEMAP_FAIL_THRESHOLD - 1; i++) t.failure();
    t.success();
    for (let i = 0; i < BASEMAP_FAIL_THRESHOLD - 1; i++) t.failure();
    expect(t.notice).toBeNull();
  });

  it('닫은 뒤 실패가 더 와도 다시 뜨지 않고, 같은 세션의 새 지도에서도 안 뜬다', () => {
    const s = memSession();
    const t = createBasemapTracker({ session: s, log: () => undefined });
    for (let i = 0; i < BASEMAP_FAIL_THRESHOLD; i++) t.failure();
    t.dismiss();
    expect(t.notice).toBeNull();
    for (let i = 0; i < BASEMAP_FAIL_THRESHOLD * 3; i++) expect(t.failure()).toBeNull();
    expect(t.noKey()).toBeNull();
    expect(s.m.get(BASEMAP_NOTICE_SESSION_KEY)).toBe('1');
    const t2 = createBasemapTracker({ session: s, log: () => undefined });
    for (let i = 0; i < BASEMAP_FAIL_THRESHOLD; i++) t2.failure();
    expect(t2.notice).toBeNull();
  });

  it('키 없음 안내와 콘솔 한 줄(키 값 없음)', () => {
    const q = quiet();
    const t = createBasemapTracker({ session: null, log: q.log });
    expect(t.noKey()).toBe('no_key');
    t.noKey();
    expect(q.lines).toEqual([BASEMAP_CONSOLE_TEXT.no_key]);
    expect(q.lines[0]!.startsWith('[basemap]')).toBe(true);
  });

  it('세션 저장소가 오류를 내도 동작한다', () => {
    const bad = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    const t = createBasemapTracker({ session: bad, log: () => undefined });
    expect(t.noKey()).toBe('no_key');
    t.dismiss();
    expect(t.notice).toBeNull();
    expect(t.failure()).toBeNull();
  });

  it('안내 문구', () => {
    expect(BASEMAP_NOTICE_TEXT.no_key).toBe('배경 지도를 불러오지 못했어요. 지도 열쇠가 설정되지 않았어요.');
    // P59F D224: 타일 실패 안내는 원인을 떠넘기지 않는 한 줄
    expect(BASEMAP_NOTICE_TEXT.tile_failed).toBe('배경 지도를 잠시 불러오지 못했어요. 단지 정보는 그대로 볼 수 있어요.');
  });
});
