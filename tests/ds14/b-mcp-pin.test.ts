/**
 * DS14-B B-pre(D628) MCP 묶음 버전 고정 — D531부터 버전을 묶음 머리에서 계산만 해서, 입력(코드·단지 마스터)이 바뀌어도
 * verify(build:mcp --check는 "묶음이 새것인지"만 봄)가 잡지 못했다. 이제 고정값과 다르면 실패한다(바꾸려면 D번호 + 고정값 수정).
 * `/api/health`의 bundleVersion은 서버 묶음 버전이라 MCP 버전과 다른 값이어야 정상(헷갈리지 않게 같이 확인).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { bundleVersionFromCode } from '../../scripts/mcp/bundle';
import { MCP_BUNDLE_VERSION, MCP_BUNDLE_VERSION_PINNED } from '../helpers/mcpBundleVersion';

const root = path.resolve(__dirname, '../..');

describe('MCP 묶음 버전 고정(D628)', () => {
  it('계산한 MCP 묶음 버전 = 고정값(바뀌었으면 D번호를 적고 고정값을 고친다)', () => {
    expect(MCP_BUNDLE_VERSION).toBe(MCP_BUNDLE_VERSION_PINNED);
  });
  it('서버 묶음 버전(/api/health bundleVersion)은 MCP 버전과 다른 값', () => {
    const server = fs.readFileSync(path.join(root, 'api/_lib/serverBundle.js'), 'utf8');
    const v = bundleVersionFromCode(server) ?? server.match(/SERVER_BUNDLE_VERSION\s*=\s*(?:true \? )?"([0-9a-f]{12})"/)?.[1];
    expect(v).toMatch(/^[0-9a-f]{12}$/);
    expect(v).not.toBe(MCP_BUNDLE_VERSION_PINNED);
  });
});
