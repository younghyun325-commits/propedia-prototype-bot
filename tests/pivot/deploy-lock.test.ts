/**
 * A01 C-2 배포 잠금·C-3 포트 분리.
 * - Vercel CLI로 배포·--prod·env pull·link를 하는 npm 스크립트·코드는 H-63 확인(scripts/guard/deployGate.ts)을 맨 앞에 거쳐야 한다.
 * - H-63이 confirmed가 아니면 deploy:guard가 "H-63(새 배포 환경) 확인 전에는 배포하지 않습니다"와 종료 코드 1.
 * - 로컬 포트는 원본 + 10(D270), 개발·미리보기 서버는 strictPort.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { DEPLOY_BLOCKED_TEXT, DEPLOY_GATE_ID, deployAllowed } from '../../scripts/guard/deployGate';
import { readGates, type Gate } from '../../scripts/check-release';
import { DEV_PORT, PREVIEW_PORT, REVIEW_PORT_RANGE } from '../../api/_lib/ports';
import { PREVIEW_PORTS } from '../../scripts/review/runner';
import { LOCAL_MCP_URL } from '../../scripts/mcp/inProcess';

const ROOT = path.resolve(__dirname, '..', '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };

/** vercel CLI로 배포·연결·환경 변수 받기를 하는 명령 */
const VERCEL_DEPLOY_RE = /\bvercel\b(?:\s+(?:deploy|link|env\s+pull|--prod|pull|promote|rollback)|\s*$|\s+[^-\s])/;

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|mjs|js|cjs)$/.test(e.name)) out.push(p);
  }
  return out;
}

describe('A01 배포 잠금', () => {
  it('H-63이 release-gates.yaml에 있고 confirmed 전에는 배포가 막힌다', () => {
    const gates = readGates(path.join(ROOT, 'data-src', 'release-gates.yaml'));
    const h63 = gates.find((g) => g.id === DEPLOY_GATE_ID);
    expect(h63).toBeDefined();
    expect(h63!.preview_waivable).toBe(true);
    const h62 = gates.find((g) => g.id === 'H-62');
    expect(h62?.preview_waivable).toBe(false);
    const base = h63!;
    expect(deployAllowed([{ ...base, status: 'open' }])).toBe(false);
    expect(deployAllowed([{ ...base, status: 'waived_preview' } as Gate])).toBe(false);
    expect(deployAllowed([{ ...base, status: 'confirmed', confirmed_on: '2026-12-01', confirmed_by: '영현' }])).toBe(true);
    expect(deployAllowed([])).toBe(false);
  });

  it('npm run deploy:guard — 지금(H-63 열림)은 안내 문장과 종료 코드 1', () => {
    expect(pkg.scripts['deploy:guard']).toBe('tsx scripts/guard/deployGate.ts');
    const r = spawnSync(process.execPath, [path.join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs'), path.join(ROOT, 'scripts', 'guard', 'deployGate.ts')], { cwd: ROOT, encoding: 'utf8' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(DEPLOY_BLOCKED_TEXT);
  });

  it('vercel CLI를 부르는 npm 스크립트는 deploy:guard를 맨 앞에', () => {
    for (const [name, cmd] of Object.entries(pkg.scripts)) {
      if (!VERCEL_DEPLOY_RE.test(cmd)) continue;
      expect(cmd.startsWith('npm run deploy:guard &&'), `${name}: ${cmd}`).toBe(true);
    }
  });

  it('scripts/에서 vercel CLI를 실행하는 코드는 assertDeployAllowed를 부른다(안내 글 속 명령은 실행이 아니라 제외)', () => {
    const exec = /\b(?:spawn|spawnSync|exec|execSync|execFile|execFileSync|run)\(\s*[`'"](?:npx\s+)?vercel\b/;
    const bad = walk(path.join(ROOT, 'scripts'))
      .filter((f) => exec.test(fs.readFileSync(f, 'utf8')))
      .filter((f) => !fs.readFileSync(f, 'utf8').includes('assertDeployAllowed('))
      .map((f) => path.relative(ROOT, f));
    expect(bad).toEqual([]);
  });
});

describe('A01 포트 분리(D270)', () => {
  it('원본 + 10', () => {
    expect([DEV_PORT, PREVIEW_PORT]).toEqual([5183, 4183]);
    // 4190은 브라우저·fetch가 막는 포트라 화면 검사 범위는 4200~4209
    expect(REVIEW_PORT_RANGE).toEqual([4200, 4209]);
    expect(PREVIEW_PORTS).toEqual(REVIEW_PORT_RANGE);
    expect(LOCAL_MCP_URL).toBe(`http://localhost:${PREVIEW_PORT}/api/mcp`);
  });
  it('vite.config.ts: 개발·미리보기 서버 포트를 ports.ts에서 읽고 strictPort', () => {
    const v = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
    expect(v).toContain("from './api/_lib/ports'");
    expect(v).toMatch(/server:\s*\{\s*port:\s*DEV_PORT,\s*strictPort:\s*true\s*\}/);
    expect(v).toMatch(/preview:\s*\{\s*port:\s*PREVIEW_PORT,\s*strictPort:\s*true\s*\}/);
  });
});
