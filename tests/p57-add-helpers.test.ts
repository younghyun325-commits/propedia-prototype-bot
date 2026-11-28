/**
 * P57 3-1·3-2 등록 도우미: 값 채우기(link_only·younghyun·true·오늘), 주석·순서 유지, 같은 기록 "이미 있어요", 포털 주소 거절, 공식 아닌 주소 경고(넣음),
 * 평면도 면적이 안 맞으면 그 단지 전용면적 목록을 보이고 넣지 않음, 네트워크 0(fetch를 부르지 않음).
 */
import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import YAML from 'yaml';
import { ADD_COPY, addFloorplanText, addRenderingText, parseAddArgs } from '../scripts/media/add';

// 실제 파일과 같은 모양의 글(테스트는 data-src/manual을 읽지 않는다 — P35 A-1). 맨 위 주석·빈 목록·끝 주석
const RENDERINGS = ['# P36 조감도 권리 기록. 이미지 파일은 public/renderings/<file>에만.', '# - rights: link_only | kogl_1 | permission', '# 예(가상 값):', '# - id: r-sample-1', '[]', ''].join('\n');
const FLOORPLANS = [
  '# 평면도 출처 기록. 권리: link_only(출처 카드만) | kogl_1(공공누리 1유형 이미지) | permission(허락 받은 이미지)',
  '# 평면도는 Claude가 찾아 넣지 않습니다(D200). 영현이 주소를 주면 add:floorplan으로 넣습니다.',
  'version: 1',
  'floorplans: []',
  '# 한 줄 모양 예시(주석):',
  '# - complex_id: "<단지 id>"',
  '',
].join('\n');
const rctx = { projectIds: ['daechi-eunma'], projectName: () => '은마아파트 재건축', today: '2026-11-27' };
const fctx = { areasOf: (id: string) => (id === 'kapt:A13583507' ? [76.79, 84.43] : null), today: '2026-11-27' };
const fetchSpy = vi.fn();

afterEach(() => vi.unstubAllGlobals());

describe('P57 등록 도우미', () => {
  it('조감도: 값 채우기·주석 유지·블록 목록, 같은 기록은 "이미 있어요"', () => {
    vi.stubGlobal('fetch', fetchSpy);
    const r = addRenderingText(RENDERINGS, 'daechi-eunma', 'https://news.seoul.go.kr/citybuild/archives/1', rctx, { title: '은마 정비계획', org: '서울특별시', date: '2025-01-02' });
    expect(r.ok).toBe(true);
    const rows = YAML.parse(r.text) as Record<string, unknown>[];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: 'r-daechi-eunma-1', project: 'daechi-eunma', title: '은마 정비계획', publisher: '서울특별시', date: '2025-01-02', rights: 'link_only', image: null, added_by: 'younghyun', confirmed: false, added_on: '2026-11-27' });
    // P63-1 결정 I: 기본은 확인 칸 없음
    expect(rows[0]).not.toHaveProperty('confirmed_by');
    expect(rows[0]).not.toHaveProperty('checked_on');
    // 맨 위 주석 그대로
    expect(r.text.startsWith(RENDERINGS.split('\n').slice(0, 4).join('\n'))).toBe(true);
    expect(r.text).not.toMatch(/^\[\s*\{/m);
    const again = addRenderingText(r.text, 'daechi-eunma', 'https://news.seoul.go.kr/citybuild/archives/1', rctx);
    expect(again).toMatchObject({ ok: false, messages: [ADD_COPY.exists] });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it('포털·중개 사이트는 넣지 않음, 공식 아님은 경고 후 넣음, https·사업 id 확인', () => {
    for (const u of ['https://new.land.naver.com/complexes/1', 'https://hogangnono.com/apt/1', 'https://www.zigbang.com/x', 'https://kbland.kr/x', 'https://www.r114.com/x', 'https://dabangapp.com/x'])
      expect(addRenderingText(RENDERINGS, 'daechi-eunma', u, rctx)).toMatchObject({ ok: false, messages: [ADD_COPY.portal] });
    const w = addRenderingText(RENDERINGS, 'daechi-eunma', 'https://blog.example.com/1', rctx);
    expect(w.ok).toBe(true);
    expect(w.messages[0]).toBe(ADD_COPY.notOfficial);
    expect(addRenderingText(RENDERINGS, 'daechi-eunma', 'http://news.seoul.go.kr/1', rctx).messages).toEqual([ADD_COPY.notHttps]);
    expect(addRenderingText(RENDERINGS, 'nope', 'https://news.seoul.go.kr/1', rctx).messages).toEqual([ADD_COPY.noProject('nope')]);
  });
  it('평면도: 면적을 평형 줄 값으로 맞춰 넣고 주석 유지, 안 맞으면 전용면적 목록, 없는 단지·중복', () => {
    const r = addFloorplanText(FLOORPLANS, 'kapt:A13583507', 84.5, 'https://www.applyhome.co.kr/x', fctx, { title: '은마 모집공고' });
    expect(r.ok).toBe(true);
    const doc = YAML.parse(r.text) as { floorplans: Record<string, unknown>[] };
    expect(doc.floorplans[0]).toMatchObject({ complex_id: 'kapt:A13583507', exclusive_m2: 84.43, rights: 'link_only', added_by: 'younghyun', confirmed: false, source_date: null, sha256: null });
    expect(r.text).toContain('# 평면도는 Claude가 찾아 넣지 않습니다(D200).');
    expect(r.text).toContain('# 한 줄 모양 예시(주석):');
    const bad = addFloorplanText(FLOORPLANS, 'kapt:A13583507', 99, 'https://www.applyhome.co.kr/x', fctx);
    expect(bad.ok).toBe(false);
    expect(bad.messages[0]).toBe(ADD_COPY.areaMismatch(99, [76.79, 84.43]));
    expect(addFloorplanText(FLOORPLANS, 'kapt:NONE', 84, 'https://www.applyhome.co.kr/x', fctx).messages).toEqual([ADD_COPY.noComplex('kapt:NONE')]);
    expect(addFloorplanText(r.text, 'kapt:A13583507', 84.43, 'https://www.applyhome.co.kr/x', fctx).messages).toEqual([ADD_COPY.exists]);
    expect(addFloorplanText(FLOORPLANS, 'kapt:A13583507', 84.43, 'https://hogangnono.com/x', fctx).messages).toEqual([ADD_COPY.portal]);
  });
  it('명령줄 옵션 읽기', () => {
    expect(parseAddArgs(['daechi-eunma', 'https://x', '--title', '제목 있음', '--org', '서울', '--date', '2025-01-01'])).toEqual({
      pos: ['daechi-eunma', 'https://x'],
      opts: { title: '제목 있음', org: '서울', date: '2025-01-01' },
    });
  });
  it('도우미 코드에 네트워크 호출이 없음', () => {
    const src = fs.readFileSync('scripts/media/add.ts', 'utf8');
    expect(src).not.toMatch(/\bfetch\(|https?\.request|node:http/);
  });
});
