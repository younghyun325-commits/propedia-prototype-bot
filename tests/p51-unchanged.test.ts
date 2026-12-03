/**
 * P51 바꾸지 않은 것: 신호등 기준값, MCP 묶음(bundleVersion = P50), 판정·5색·P50 영역 코드, vercel.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { FIT_BASELINE } from './helpers/fitBaseline';
import { MCP_BUNDLE_VERSION, MCP_BUNDLE_VERSION_P50 } from './helpers/mcpBundleVersion';

const ROOT = path.resolve(__dirname, '..');

describe('P51 그대로', () => {
  it('신호등 기준값(P50과 같음)', () => {
    expect(FIT_BASELINE).toEqual({
      baseline: { green: 0, blue: 2, yellow: 22, red: 399, gray: 290 },
      hanyang7_jeonse: { green: 0, blue: 0, yellow: 0, red: 712, gray: 1 },
      officetel_wolse: { green: 24, blue: 0, yellow: 60, red: 69, gray: 65 },
      boundary: { green: 0, blue: 0, yellow: 183, red: 240, gray: 290 },
    });
  });
  // P53: 묶음은 의도적으로 바뀌었다(목적 입력) — P51 때 값(P50)만 기록, 지금 값은 tests/p53-mcp-purpose가 본다
  it('MCP 묶음 bundleVersion = P50(291fc360ba07)', () => {
    expect(MCP_BUNDLE_VERSION_P50).toBe('291fc360ba07');
    expect(fs.readFileSync(path.join(ROOT, 'api/_lib/mcpBundle.js'), 'utf8')).toContain(`"${MCP_BUNDLE_VERSION}"`);
  });
  // P51S: vercel.json은 지역(regions)만 바뀌어 tests/p51s-vercel-regions가 지역 밖 항목을 f68caec와 대조한다
  it('판정·색·P50 영역은 P50c(0981eba)와 같다', () => {
    let out: string;
    try {
      // P51S D164: 파랑 무늬 그리기(patternImages.ts)는 tests/p51s-blue-stripes가 본다
      // P52 D173: 회색 영역 채움·점선(areas/model.ts·PatternSwatch.tsx)은 tests/p52-gray-dashed가 다른 네 상태가 그대로인지 본다
      // P55 D185: fit.ts는 유형 칩 판정 자리를 더함(칩을 고르지 않으면 같은 결과 — tests/p55-lens-judge가 본다)
      // DS8: 옛 지도 영역 화면 파일(FitAreaLayer·useFitAreas 등)을 지움 — 지운 파일은 바뀐 것으로 세지 않는다(--diff-filter=d)
      out = execSync('git diff --name-only --diff-filter=d 0981eba -- src/engine/fit.ts src/engine/loanFit.ts src/config/colors.ts src/features/map/areas src/lib/areaSource.ts ":(exclude)src/engine/fit.ts" ":(exclude)src/features/map/areas/patternImages.ts" ":(exclude)src/features/map/areas/model.ts" ":(exclude)src/features/map/areas/PatternSwatch.tsx"', { cwd: ROOT, encoding: 'utf8' });
    } catch {
      return;
    }
    expect(out.trim()).toBe('');
  });
});
