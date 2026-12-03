/**
 * P59F D224 배경 타일이 그림이 아니거나 연속으로 실패하면: 원인을 사용자에게 떠넘기지 않는 한 줄을 **한 번만**.
 * 화면 검사(REVIEW_ONLY=p59f)는 타일을 200 text/html로 바꿔 끼우고 안내가 1번인지·지도·카드가 그대로인지 본다(검사 절이 있는지도 여기서 확인).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASEMAP_CONSOLE_TEXT, BASEMAP_FAIL_THRESHOLD, BASEMAP_NOTICE_TEXT, createBasemapTracker } from '../src/features/map/map/basemapStatus';
import { REPORT_OWNERS, REVIEW_MODES } from '../scripts/review/runner';

const ROOT = path.resolve(__dirname, '..');

describe('P59F D224 배경 타일 실패 안내', () => {
  it('문구: 잠시 못 불러왔고 단지 정보는 그대로(등록 확인을 사용자에게 시키지 않음)', () => {
    expect(BASEMAP_NOTICE_TEXT.tile_failed).toBe('배경 지도를 잠시 불러오지 못했어요. 단지 정보는 그대로 볼 수 있어요.');
    expect(BASEMAP_NOTICE_TEXT.tile_failed).not.toContain('등록');
    expect(BASEMAP_CONSOLE_TEXT.tile_failed).toContain('점검');
  });
  it('연속 실패가 기준에 닿으면 한 번만(콘솔도 한 줄)', () => {
    const lines: string[] = [];
    const t = createBasemapTracker({ session: null, log: (l) => lines.push(l) });
    for (let i = 0; i < BASEMAP_FAIL_THRESHOLD - 1; i++) expect(t.failure()).toBeNull();
    for (let i = 0; i < 30; i++) t.failure();
    expect(t.notice).toBe('tile_failed');
    expect(lines).toHaveLength(1);
  });
  it('화면 검사 절 p59f가 있고 보고서 주인이 정해져 있다(타일을 text/html로 바꿔 끼움)', () => {
    expect(REVIEW_MODES as readonly string[]).toContain('p59f');
    expect(REPORT_OWNERS['BASEMAP_P59F.md']).toEqual(['p59f']);
    const src = fs.readFileSync(path.join(ROOT, 'scripts', 'review', 'screens.ts'), 'utf8');
    expect(src).toContain("runs('p59f')");
    expect(src).toContain("'text/html; charset=utf-8'");
    expect(src).toContain('api.vworld.kr/req/wmts');
  });
});
