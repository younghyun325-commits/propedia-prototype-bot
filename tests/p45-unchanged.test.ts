/**
 * P45 바꾸지 않은 것: gosi.json·public/data/map 스냅샷(sha256 = bbfdb6a), 신호등 4시나리오(= P44), MCP 묶음 bundleVersion 0788dbc6edd0.
 * 쪽 이미지는 public/data/pages/ 복사본으로, 쉬운 설명은 gosi-plain.json으로 따로 둔다(원래 자료 파일은 고치지 않음).
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { classifyAll, countByStatus } from '../src/engine/fit';
import { countDataOf } from './helpers/p31Data';
import { MCP_BUNDLE_VERSION } from './helpers/mcpBundleVersion';

const ROOT = process.cwd();
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');

/** bbfdb6a(P44R) 기준 */
const GOSI_SHA = 'c48e7d1a3b0c5673b9e94df84d8eaab3ef62767a1a1781ebe538dfa32097db89';
const MAP_FILES = 1405;
const MAP_TREE_SHA = '98b2b03ab6a481a52351add8fe8d42796896d5d348e6964bc972b73f7c7b191b';

function mapTree(): { n: number; hash: string } {
  const base = path.join(ROOT, 'public', 'data', 'map');
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(path.join(d, e.name));
      else out.push(path.join(d, e.name));
    }
  };
  walk(base);
  out.sort();
  const h = createHash('sha256');
  for (const f of out) {
    h.update(path.relative(base, f).split(path.sep).join('/'));
    h.update(sha(fs.readFileSync(f)));
  }
  return { n: out.length, hash: h.digest('hex') };
}

const NOW = '2026-11-24T00:00:00.000Z';
const P44 = {
  baseline: { green: 2, yellow: 25, red: 396, gray: 290 },
  hanyang7_jeonse: { green: 0, yellow: 0, red: 712, gray: 1 },
  officetel_wolse: { green: 24, yellow: 60, red: 69, gray: 65 },
  boundary: { green: 0, yellow: 183, red: 240, gray: 290 },
} as const;

describe('P45 바꾸지 않은 것', () => {
  it('gosi.json sha256 그대로', () => {
    expect(sha(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'gosi.json')))).toBe(GOSI_SHA);
  });

  it('public/data/map 스냅샷(파일 수·내용) 그대로', () => {
    expect(mapTree()).toEqual({ n: MAP_FILES, hash: MAP_TREE_SHA });
  });

  for (const preset of PRESETS)
    it(`${preset.id}: 신호등 수 = P44`, () => {
      const st = preset.build();
      const profile = applyDerive(profileFromSections(st.sections, { now: NOW, batchId: 'p45' }), { now: NOW }).profile;
      expect(countByStatus(classifyAll(profile, countDataOf(st.sections)).value, null)).toEqual(P44[preset.id as keyof typeof P44]);
    });

  // P46: 묶음이 의도적으로 바뀌어 버전은 tests/helpers/mcpBundleVersion.ts 한 곳
  it('MCP 묶음 bundleVersion = 고정한 값', () => {
    const js = fs.readFileSync(path.join(ROOT, 'api', '_lib', 'mcpBundle.js'), 'utf8');
    expect(js).toContain(`MCP_BUNDLE_VERSION = true ? "${MCP_BUNDLE_VERSION}"`);
  });
});
