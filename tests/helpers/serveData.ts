/**
 * 실제 public/data를 /data/ 경로로 그대로 돌려주는 fetch 가짜(시험 공용). DS8: 옛 전 화면 스모크 도구(smokeHarness)를 지우며 받기 부분만 옮겼다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { vi } from 'vitest';

const DATA = path.resolve(__dirname, '../../public/data');
const cache = new Map<string, string | null>();
function serve(url: string): string | null {
  const u = url.split('?')[0]!;
  if (!u.startsWith('/data/')) return null;
  if (!cache.has(u)) {
    const f = path.join(DATA, ...u.slice('/data/'.length).split('/'));
    cache.set(u, fs.existsSync(f) && fs.statSync(f).isFile() ? fs.readFileSync(f, 'utf8') : null);
  }
  return cache.get(u)!;
}

export function installFetch(): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const body = serve(String(url));
      return body === null ? new Response('not found', { status: 404 }) : new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
    }),
  );
}
