/**
 * P33 A-3 "조건 맞음"(가격·교육, 추정 중심 기준)과 신호등 "조건에 맞아요"가 헷갈리지 않게:
 * 화면 문구(src .ts/.tsx, 주석 제외)에서 "조건 맞음·조건 맞는"은 늘 "가격·교육 조건 맞…"으로만 쓴다.
 * A-4 범례 아래 위치 없는 단지 수.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { REGION_COLUMN_LABEL } from '../src/lib/regionColumns';
import { NO_MATCHES_TEXT, REGION_SORT_LABEL } from '../src/engine/regions';
import { S13_MATCH_CHIP, S13_PRICE_EDU_LABEL } from '../src/lib/s13Model';
import { fitNoLocationNote } from '../src/lib/fitView';
import { noLocationCountOf } from '../src/features/map/panel/fitLegendModel';
import { fitStyle } from '../src/lib/fitView';

const SRC = path.resolve(__dirname, '../src');
function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return files(p);
    return /\.tsx?$/.test(d.name) && !/\.test\./.test(d.name) ? [p] : [];
  });
}
const stripComments = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

export const PRICE_EDU_MATCH = '가격·교육 조건 맞음(추정 중심)';

describe('P33 A-3 "조건 맞음" 단독 사용 0', () => {
  it('src 화면 문구에 "가격·교육"이 붙지 않은 "조건 맞음·조건 맞는"이 없다', () => {
    const bad: string[] = [];
    for (const f of files(SRC)) {
      stripComments(fs.readFileSync(f, 'utf8'))
        .split('\n')
        .forEach((line, i) => {
          if (/조건 맞(음|는)/.test(line.replaceAll('가격·교육 조건 맞', ''))) bad.push(`${path.relative(SRC, f)}:${i + 1} ${line.trim()}`);
        });
    }
    expect(bad).toEqual([]);
  });
  it('S12 열·정렬 이름과 S13 탭·범례 이름이 같은 이름', () => {
    expect(REGION_COLUMN_LABEL.matches).toBe(PRICE_EDU_MATCH);
    expect(REGION_SORT_LABEL.matches).toBe(PRICE_EDU_MATCH);
    expect(S13_MATCH_CHIP).toBe(PRICE_EDU_MATCH);
    expect(S13_PRICE_EDU_LABEL.startsWith(PRICE_EDU_MATCH)).toBe(true);
    expect(NO_MATCHES_TEXT.startsWith('가격·교육 ')).toBe(true);
  });
  it('신호등 초록 이름은 "내 돈으로 맞아요"(P46 D113 — 가격·교육 조건 맞음과 다른 말)', () => {
    expect(fitStyle('green').label).toBe('내 돈으로 맞아요');
    expect(fitStyle('blue').label).toBe('대출을 더하면 맞아요');
    expect(PRICE_EDU_MATCH).not.toContain('맞아요');
  });
});

describe('P33 A-4 범례 아래 위치 없는 단지', () => {
  const nl = [
    { complexId: 'a', name: 'A', assetType: 'apartment' as const, bjd: '1168010100' },
    { complexId: 'b', name: 'B', assetType: 'officetel' as const, bjd: '1168010100' },
    { complexId: 'c', name: 'C', assetType: 'apartment' as const, bjd: '1168010300' },
  ];
  it('고른 동만 센다', () => {
    expect(noLocationCountOf(nl, '1168010100')).toBe(2);
    expect(noLocationCountOf(nl, '1168010300')).toBe(1);
    expect(noLocationCountOf(nl, '1168010500')).toBe(0);
  });
  it('문구', () => {
    expect(fitNoLocationNote(3)).toBe('위치 정보가 없는 단지 3곳은 지도에 안 보여요');
  });
});
