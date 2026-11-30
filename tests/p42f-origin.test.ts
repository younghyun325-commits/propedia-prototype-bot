/**
 * P42f B 기준 주소 한 곳(api/_lib/origin.ts getPublicOrigin): 링크는 운영 도메인 우선, 자료 받기는 지금 배포 우선.
 * 옛 기본 주소(원본 지도 배포)가 소스에 남지 않았는지도 본다(테스트·문서 제외).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PUBLIC_ORIGIN, getPublicOrigin, normalizeOrigin } from '../api/_lib/origin';
import { allowedAppOrigin } from '../src/mcp/connect';
import { dataOriginOf, handleMcpRequest, linkOriginOf, type McpDeps } from '../src/mcp/server';
import { linkOriginVerdict } from '../scripts/mcp/checkRemote';

const PUB = 'https://pub.example';
const PROD = 'propedia-prod.example';
const HERE = 'propedia-git-main-abc.vercel.app';

describe('P42f getPublicOrigin', () => {
  it('네 가지 환경 변수 조합(링크)', () => {
    expect(getPublicOrigin('link', { PUBLIC_SITE_URL:PUB, VERCEL_PROJECT_PRODUCTION_URL: PROD, VERCEL_URL: HERE })).toBe(PUB);
    expect(getPublicOrigin('link', { VERCEL_PROJECT_PRODUCTION_URL: PROD, VERCEL_URL: HERE })).toBe(`https://${PROD}`);
    expect(getPublicOrigin('link', { VERCEL_URL: HERE })).toBe(`https://${HERE}`);
    expect(getPublicOrigin('link', {})).toBe(DEFAULT_PUBLIC_ORIGIN);
  });

  it('자료 받기는 지금 배포가 운영 도메인보다 먼저', () => {
    expect(getPublicOrigin('data', { PUBLIC_SITE_URL:PUB, VERCEL_PROJECT_PRODUCTION_URL: PROD, VERCEL_URL: HERE })).toBe(PUB);
    expect(getPublicOrigin('data', { VERCEL_PROJECT_PRODUCTION_URL: PROD, VERCEL_URL: HERE })).toBe(`https://${HERE}`);
    expect(getPublicOrigin('data', { VERCEL_PROJECT_PRODUCTION_URL: PROD })).toBe(`https://${PROD}`);
    expect(getPublicOrigin('data', {})).toBe(DEFAULT_PUBLIC_ORIGIN);
    expect(getPublicOrigin('link', { VERCEL_PROJECT_PRODUCTION_URL: PROD, VERCEL_URL: HERE })).not.toBe(
      getPublicOrigin('data', { VERCEL_PROJECT_PRODUCTION_URL: PROD, VERCEL_URL: HERE }),
    );
  });

  it('끝 / 제거·빈 값·https:// 붙이기', () => {
    expect(getPublicOrigin('link', { PUBLIC_SITE_URL:'https://pub.example///' })).toBe(PUB);
    expect(getPublicOrigin('link', { PUBLIC_SITE_URL:'   ', VERCEL_PROJECT_PRODUCTION_URL: `${PROD}/` })).toBe(`https://${PROD}`);
    expect(getPublicOrigin('link', { PUBLIC_SITE_URL:'http://localhost:4180/' })).toBe('http://localhost:4180');
    expect(normalizeOrigin('')).toBeNull();
    expect(normalizeOrigin(null)).toBeNull();
    expect(DEFAULT_PUBLIC_ORIGIN.endsWith('/')).toBe(false);
  });

  it('서버 함수들이 같은 순서를 쓴다', () => {
    expect(linkOriginOf({ productionUrl: PROD, vercelUrl: HERE })).toBe(`https://${PROD}`);
    expect(dataOriginOf(null, HERE, PROD)).toBe(`https://${HERE}`);
    // 연결 코드: 운영 도메인과 이 배포 주소를 앱 origin으로 받는다
    const d = { productionUrl: PROD, vercelUrl: HERE };
    expect(allowedAppOrigin(`https://${PROD}`, d)).toBe(true);
    expect(allowedAppOrigin(`https://${HERE}`, d)).toBe(true);
    expect(allowedAppOrigin('https://evil.example', d)).toBe(false);
    expect(allowedAppOrigin(DEFAULT_PUBLIC_ORIGIN, {})).toBe(true);
  });

  it('미리보기 배포에서 만든 링크도 운영 도메인으로', async () => {
    const deps: McpDeps = { loadData: () => Promise.reject(new Error('안 씀')), productionUrl: PROD, vercelUrl: HERE, log: () => undefined };
    const call = (body: unknown) =>
      handleMcpRequest(
        new Request(`https://${HERE}/api/mcp`, {
          method: 'POST',
          headers: { host: HERE, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
          body: JSON.stringify(body),
        }),
        deps,
      );
    const init = await (
      await call({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } } })
    ).json();
    expect(init.result.serverInfo.websiteUrl).toBe(`https://${PROD}`);
    const res = await (
      await call({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'build_condition_link', arguments: { fields: { use: { value: 'live', basis: 'said' } } } } })
    ).json();
    const link = res.result.structuredContent.link as string;
    expect(new URL(link).origin).toBe(`https://${PROD}`);
  });
});

describe('P42f mcp:check-remote 링크 앞부분 판정', () => {
  it('확인한 주소 또는 서버 운영 도메인과 같아야 통과', () => {
    expect(linkOriginVerdict('https://a.example/#c=2.x', 'https://a.example').ok).toBe(true);
    expect(linkOriginVerdict('https://prod.example/#c=2.x', 'https://a.example', 'https://prod.example').ok).toBe(true);
    const bad = linkOriginVerdict('https://old.example/#c=2.x', 'https://a.example', null);
    expect(bad.ok).toBe(false);
    expect(bad.hint).toContain('링크가 다른 사이트(https://old.example)를 가리켜요. Vercel 환경 변수 PUBLIC_SITE_URL을 확인하거나 비워 두세요.');
    expect(bad.hint).toContain('번들이 옛 코드');
    expect(linkOriginVerdict('not a url', 'https://a.example').ok).toBe(false);
  });
});

describe('P42f 옛 기본 주소가 소스에서 사라졌다', () => {
  it('src·api·scripts·설정 파일에 옛 주소가 없다', () => {
    const OLD = ['propedia-prototype', 'vercel.app'].join('.');
    const root = process.cwd();
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (e.name !== 'node_modules') walk(p);
        } else if (/\.(ts|tsx|js|mjs|cjs|json)$/.test(e.name) && fs.readFileSync(p, 'utf8').includes(OLD)) hits.push(path.relative(root, p));
      }
    };
    for (const d of ['src', 'api', 'scripts']) walk(path.join(root, d));
    for (const f of ['vite.config.ts', 'vercel.json', 'package.json', '.env.example']) {
      const p = path.join(root, f);
      if (fs.existsSync(p) && fs.readFileSync(p, 'utf8').includes(OLD)) hits.push(f);
    }
    expect(hits).toEqual([]);
  });
});
