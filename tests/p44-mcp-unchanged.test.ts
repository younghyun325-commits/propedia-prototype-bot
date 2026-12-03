/**
 * P44 MCP 묶음 변경 없음: 커밋된 api/_lib/mcpBundle.js의 원본 해시 = 지금 원본, bundleVersion 0788dbc6edd0 그대로,
 * 묶음 입력에 P44 파일(평형 정보)이 없고, build:mcp --check가 통과한다(평형 정보를 링크·연결 코드·서버로 보내지 않음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { bundleVersionOf, inputsHash, readBundleStamp, readRepoFile, MCP_BUNDLE_OUT } from '../scripts/mcp/bundle';
import { MCP_BUNDLE_VERSION } from './helpers/mcpBundleVersion';

const ROOT = process.cwd();
const code = fs.readFileSync(path.join(ROOT, MCP_BUNDLE_OUT), 'utf8');
const stamp = readBundleStamp(code)!;

describe('P44 MCP 묶음 그대로', () => {
  // P46: 묶음이 의도적으로 바뀌었다 — 버전은 tests/helpers/mcpBundleVersion.ts 한 곳
  it('bundleVersion = 고정한 값, 원본 해시 = 지금 원본', () => {
    expect(bundleVersionOf(stamp.hash, stamp.dataHash)).toBe(MCP_BUNDLE_VERSION);
    expect(inputsHash(stamp.inputs, readRepoFile(ROOT))).toBe(stamp.hash);
  });
  // P49 D139: get_complex facts_for_ai가 공개 자료 complex-areas.json(평형대 매매 건수)·평형 정보 요약 문구를 읽는다(사용자 자료가 아님).
  // 화면 부품·불러오기(loadComplexAreas)는 여전히 묶음에 없고, 평형 정보를 링크·연결 코드에 싣지 않는다.
  it('묶음 입력에 평형 정보 화면 부품·불러오기가 없다(P49부터 공개 자료 읽기만)', () => {
    expect(stamp.inputs.filter((f) => /loadComplexAreas|components\/area\//.test(f))).toEqual([]);
    expect(code).toContain('gangnam/complex-areas.json');
    expect(fs.readFileSync(path.join(ROOT, 'src', 'domain', 'conditionLink.ts'), 'utf8')).not.toMatch(/complexAreas|areaInfo/);
  });
  it('build:mcp --check 통과', () => {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs'), 'scripts/mcp/bundle.ts', '--check'], { cwd: ROOT, encoding: 'utf8' });
    expect(r.status, `${r.stdout}\n${r.stderr}`).toBe(0);
  }, 120_000);
});
