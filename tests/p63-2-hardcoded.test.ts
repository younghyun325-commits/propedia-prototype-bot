/**
 * P63-2 §5-2: 자료 결과를 일부러 박아 둔 회귀 값 17줄에는 "고정 의도" 표시가 있어야 한다(docs/review/HARDCODED_COUNTS.md §6).
 * 표시가 빠지면(숫자만 새로 박으면) 실패 — 사람이 그 숫자의 뜻을 보고 고치게.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const MARK = '고정 의도';
const PLACES: [file: string, needle: string][] = [
  ['tests/p42d-demolish-candidates.test.ts', 'toHaveLength(48)'],
  ['tests/p43-eunma-demolish-48.test.ts', 'toHaveLength(48)'],
  ['tests/p60-eunma-massing.test.ts', 'toHaveLength(29)'],
  ['tests/p60-eunma-massing.test.ts', 'toHaveLength(16)'],
  ['tests/p60-eunma-massing.test.ts', 'hide_existing).toHaveLength(48)'],
  ['tests/p60-mcp-plan-massing.test.ts', 'building_count: 36'],
  ['tests/p61-2-dogok.test.ts', 'building_count: 10'],
  ['tests/p61-2-dogok.test.ts', "plan_stage: 'unknown', tower_count: 7"],
  ['tests/p36-gosi-feed.test.ts', 'toHaveLength(10)'],
  ['tests/p36-gosi-feed.test.ts', 'toHaveLength(11)'],
  ['tests/p44-area-card.test.tsx', 'toHaveLength(13)'],
  ['tests/p58-land-price-ui.test.tsx', 'toHaveLength(37)'],
  ['tests/p59-audit.test.ts', 'toHaveLength(23)'],
  ['tests/p14.test.ts', 'toHaveLength(19)'],
  ['tests/p50-footprints-file.test.ts', 'toHaveLength(699)'],
  ['tests/p30-land-permit.test.ts', 'size).toBe(218)'],
];

describe('P63-2 하드코딩 숫자 — 고정 의도 표시', () => {
  it.each(PLACES)('%s: %s 줄에 표시', (file, needle) => {
    const lines = readFileSync(file, 'utf8').split('\n').filter((l) => l.includes(needle));
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect(l).toContain(MARK);
  });
  it('문서 §6에 남은 수가 적혀 있다', () => {
    const doc = readFileSync('docs/review/HARDCODED_COUNTS.md', 'utf8');
    expect(doc).toContain('남은 수: 0(자료에서 읽게 바꿀 곳) · 고정 의도 17줄(12파일)');
  });
});
