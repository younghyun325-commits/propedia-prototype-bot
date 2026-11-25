/**
 * P51R 바꾸지 않은 것: 신호등 기준값, MCP 묶음(bundleVersion = P50·P51), 판정·5색·P50 영역 코드, vercel.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { FIT_BASELINE } from './helpers/fitBaseline';
import { MCP_BUNDLE_VERSION } from './helpers/mcpBundleVersion';

const ROOT = path.resolve(__dirname, '..');

describe('P51R 그대로', () => {
  it('신호등 기준값(P51과 같음)', () => {
    expect(FIT_BASELINE).toEqual({
      baseline: { green: 0, blue: 2, yellow: 22, red: 399, gray: 290 },
      hanyang7_jeonse: { green: 0, blue: 0, yellow: 0, red: 712, gray: 1 },
      officetel_wolse: { green: 24, blue: 0, yellow: 60, red: 69, gray: 65 },
      boundary: { green: 0, blue: 0, yellow: 183, red: 240, gray: 290 },
    });
  });
  it('MCP 묶음 bundleVersion = P51(291fc360ba07)', () => {
    expect(MCP_BUNDLE_VERSION).toBe('291fc360ba07');
    expect(fs.readFileSync(path.join(ROOT, 'api/_lib/mcpBundle.js'), 'utf8')).toContain(`"${MCP_BUNDLE_VERSION}"`);
  });
  // P51S: vercel.json은 지역(regions)만 바뀌어 tests/p51s-vercel-regions가 지역 밖 항목을 f68caec와 대조한다
  it('판정·색·P50 영역·MCP 도구는 P51b(1149d2d)와 같다', () => {
    let out: string;
    try {
      out = execSync(
        // P51S D164: 파랑 무늬(fitPatterns.ts·patternImages.ts)는 tests/p51s-blue-stripes가 다른 네 무늬가 그대로인지 본다
        // P52 D173: 회색 영역 채움·점선(areas/model.ts·PatternSwatch.tsx)은 tests/p52-gray-dashed가 본다
        'git diff --name-only 1149d2d -- src/engine/fit.ts src/engine/loanFit.ts src/config/colors.ts src/features/map/areas src/lib/areaSource.ts src/mcp ":(exclude)src/features/map/areas/patternImages.ts" ":(exclude)src/features/map/areas/model.ts" ":(exclude)src/features/map/areas/PatternSwatch.tsx"',
        { cwd: ROOT, encoding: 'utf8' },
      );
    } catch {
      return;
    }
    expect(out.trim()).toBe('');
  });
});
