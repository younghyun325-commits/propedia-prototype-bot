/**
 * P57 D197 평면도 기록 검사: 권리 3단계(link_only + 이미지 → 실패, kogl_1·permission → 이미지·sha256 필수, permission → 허락 기록), 이미지 파일 있음,
 * 같은 단지·면적·주소 중복 금지, https만, 결과 파일 모양. 가짜 기록은 이 파일 안에서만 만든다.
 */
import { describe, expect, it } from 'vitest';
import { checkFloorplans, floorplansFile } from '../scripts/media/floorplans';

const AREAS: Record<string, number[]> = { 'kapt:X': [59.97, 84.97] };
const areasOf = (id: string) => AREAS[id] ?? null;
const SHA = 'a'.repeat(64);
const row = (o: Record<string, unknown> = {}) => ({
  complex_id: 'kapt:X',
  exclusive_m2: 84.97,
  source_org: '한국부동산원 청약홈',
  source_title: '시험 모집공고',
  source_date: '2020-01-02',
  source_url: 'https://www.applyhome.co.kr/test',
  rights: 'link_only',
  image: null,
  sha256: null,
  permission: null,
  added_by: 'younghyun',
  confirmed: true,
  added_on: '2026-11-27',
  ...o,
});
const check = (rows: unknown[], imageFiles: string[] = []) => checkFloorplans({ raw: { version: 1, floorplans: rows }, areasOf, imageFiles }).errors.join('\n');

describe('P57 평면도 기록 검사', () => {
  it('빈 목록·옳은 link_only 기록은 통과', () => {
    expect(check([])).toBe('');
    expect(checkFloorplans({ raw: { version: 1, floorplans: null }, areasOf, imageFiles: [] }).errors).toEqual([]);
    expect(check([row()])).toBe('');
  });
  it('link_only인데 이미지가 있으면 실패', () => {
    expect(check([row({ image: 'public/floorplans/a.webp', sha256: SHA })], ['a.webp'])).toContain('link_only인데 이미지');
  });
  it('kogl_1·permission은 이미지·sha256 필수, permission은 허락 기록(누가·언제·범위) 필수, 이미지 파일이 있어야 함', () => {
    expect(check([row({ rights: 'kogl_1' })])).toMatch(/이미지 파일\(image\)이 있어야[\s\S]*sha256이 있어야/);
    expect(check([row({ rights: 'kogl_1', image: 'public/floorplans/a.webp', sha256: SHA })], ['a.webp'])).toBe('');
    expect(check([row({ rights: 'kogl_1', image: 'public/floorplans/a.webp', sha256: SHA })], [])).toContain('이미지 파일 public/floorplans/a.webp가 없어요');
    expect(check([row({ rights: 'permission', image: 'public/floorplans/a.webp', sha256: SHA, permission: { by: '조합', on: null, scope: null } })], ['a.webp'])).toContain('허락 기록');
    expect(check([row({ rights: 'permission', image: 'public/floorplans/a.webp', sha256: SHA, permission: { by: '조합', on: '2026-01-01', scope: '화면 표시' } })], ['a.webp'])).toBe('');
    expect(check([], ['stray.webp'])).toContain('floorplans.yaml에 없는 이미지 파일');
  });
  it('https만, 같은 단지·면적·주소 중복 금지, 없는 단지 id', () => {
    expect(check([row({ source_url: 'http://www.applyhome.co.kr/x' })])).toContain('https://');
    expect(check([row(), row()])).toContain('이미 있어요');
    expect(check([row({ complex_id: 'kapt:NONE' })])).toContain('단지 자료에 없어요');
  });
  it('added_by: claude면 confirmed: true에 영현 확인 기록이 함께(P63-0 D242), 형식이 틀리면 형식 오류', () => {
    expect(check([row({ added_by: 'claude', confirmed: true })])).toContain('confirmed_by`와 `checked_on`을 함께');
    expect(check([row({ added_by: 'claude', confirmed: false })])).toBe('');
    expect(check([row({ rights: 'free' })])).toContain('형식');
  });
  it('결과 파일: 단지별, link_only 이미지 null, 실행 시각 없음', () => {
    const f = floorplansFile([row() as never, row({ exclusive_m2: 59.97 }) as never]);
    expect(f.source).toBe('data-src/manual/floorplans.yaml');
    expect(f.complexes['kapt:X']!.map((x) => x.exclusive_m2)).toEqual([59.97, 84.97]);
    expect(f.complexes['kapt:X']!.every((x) => x.image === null)).toBe(true);
    expect(JSON.stringify(f)).not.toMatch(/generated_at|added_on/);
  });
});
