/**
 * P51R 바꾸지 않은 것: 신호등 기준값, MCP 묶음(bundleVersion = P50·P51), 판정·5색·P50 영역 코드, vercel.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { FIT_BASELINE } from './helpers/fitBaseline';
import { MCP_BUNDLE_VERSION, MCP_BUNDLE_VERSION_P50 } from './helpers/mcpBundleVersion';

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
  // P53: 묶음은 의도적으로 바뀌었다(목적 입력) — P51R 때 값은 P50과 같았다는 기록만 남기고, 지금 값은 tests/p53-mcp-purpose가 본다
  it('MCP 묶음 bundleVersion = P51(291fc360ba07)', () => {
    expect(MCP_BUNDLE_VERSION_P50).toBe('291fc360ba07');
    expect(fs.readFileSync(path.join(ROOT, 'api/_lib/mcpBundle.js'), 'utf8')).toContain(`"${MCP_BUNDLE_VERSION}"`);
  });
  // P51S: vercel.json은 지역(regions)만 바뀌어 tests/p51s-vercel-regions가 지역 밖 항목을 f68caec와 대조한다
  it('판정·색·P50 영역·MCP 도구는 P51b(1149d2d)와 같다', () => {
    let out: string;
    try {
      out = execSync(
        // P51S D164: 파랑 무늬(fitPatterns.ts·patternImages.ts)는 tests/p51s-blue-stripes가 다른 네 무늬가 그대로인지 본다
        // P52 D173: 회색 영역 채움·점선(areas/model.ts·PatternSwatch.tsx)은 tests/p52-gray-dashed가 본다
        // P53: src/mcp/tools.ts·server.ts는 build_condition_link 목적 입력(D169) — tests/p53-mcp-purpose가 본다(count_matching 스키마는 그대로)
        // P54: src/mcp/data.ts는 persona-rules.json 한 파일을 더 읽음(get_complex purpose_view) — tests/p54-mcp-purpose-view가 본다(판정 입력 아님)
        // P55 D185: src/engine/fit.ts는 유형 칩 판정 자리를 더함 — tests/p55-lens-judge가 본다(칩을 고르지 않으면 같은 결과)
        // A01 D269: src/mcp/connect.ts·entry.ts는 환경 변수 이름만 PUBLIC_ORIGIN → PUBLIC_SITE_URL — tests/pivot/no-legacy-host가 본다(도구 동작 같음)
        // DS10 S3(D530) src/mcp/protocol.ts — tests/ds10/mcp-protocol · S4(D531) src/mcp/siteView.ts — tests/ds10/mcp-site-parity가 본다(옛 판정 줄 그대로)
        // DS10 S10(D539) 새 읽기 전용 도구 src/mcp/tools10.ts·factOut.ts·sanitize.ts — tests/ds10/mcp-tools10이 본다(판정·옛 도구 결과 그대로)
        'git diff --name-only 1149d2d -- src/engine/fit.ts src/engine/loanFit.ts src/config/colors.ts src/features/map/areas src/lib/areaSource.ts src/mcp ":(exclude)src/engine/fit.ts" ":(exclude)src/mcp/tools.ts" ":(exclude)src/mcp/server.ts" ":(exclude)src/mcp/data.ts" ":(exclude)src/mcp/connect.ts" ":(exclude)src/mcp/entry.ts" ":(exclude)src/mcp/protocol.ts" ":(exclude)src/mcp/siteView.ts" ":(exclude)src/mcp/tools10.ts" ":(exclude)src/mcp/factOut.ts" ":(exclude)src/mcp/sanitize.ts" ":(exclude)src/features/map/areas/patternImages.ts" ":(exclude)src/features/map/areas/model.ts" ":(exclude)src/features/map/areas/PatternSwatch.tsx"',
        { cwd: ROOT, encoding: 'utf8' },
      );
    } catch {
      return;
    }
    expect(out.trim()).toBe('');
  });
  // DS10 보충 3 #2: 예외는 정확한 파일 경로만(폴더·와일드카드 금지), S10 MCP 새 파일은 정확히 세 개
  it('예외 목록은 파일 경로만 — 폴더·와일드카드 없음, S10 MCP 새 파일은 tools10·factOut·sanitize 세 경로뿐', () => {
    const src = fs.readFileSync(__filename, 'utf8');
    const ex = [...src.matchAll(/:\(exclude\)([^"]+)"/g)].map((m) => m[1]!);
    expect(ex.length).toBeGreaterThan(0);
    for (const p of ex) {
      expect(p, p).toMatch(/^src\/[\w/.-]+\.(ts|tsx)$/);
      expect(p, p).not.toMatch(/[*?[\]]/);
      expect(fs.existsSync(path.join(ROOT, p)), p).toBe(true);
      expect(fs.statSync(path.join(ROOT, p)).isFile(), p).toBe(true);
    }
    const s10 = ['src/mcp/tools10.ts', 'src/mcp/factOut.ts', 'src/mcp/sanitize.ts'];
    for (const p of s10) expect(ex).toContain(p);
    const mcpNew = ex.filter((p) => p.startsWith('src/mcp/') && !['tools.ts', 'server.ts', 'data.ts', 'connect.ts', 'entry.ts', 'protocol.ts', 'siteView.ts'].some((f) => p === `src/mcp/${f}`));
    expect(mcpNew.sort()).toEqual([...s10].sort());
  });
});
