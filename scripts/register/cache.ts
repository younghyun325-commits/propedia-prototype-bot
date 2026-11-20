/** P34 건축물대장 응답 캐시(git 제외): data-src/derived/building-register-cache/<pnu>/<operation>-<page>.json */
import fs from 'node:fs';
import path from 'node:path';
import { derivedFile } from '../gangnam/common';
import type { CachedPage, RegisterCache } from './fetchCore';
import type { HubOp } from './hub';

export const REGISTER_CACHE_DIR = derivedFile('building-register-cache');

export function fileCache(dir = REGISTER_CACHE_DIR): RegisterCache {
  const file = (pnu: string, op: HubOp, page: number) => path.join(dir, pnu, `${op}-${page}.json`);
  return {
    read(pnu, op, page) {
      const f = file(pnu, op, page);
      if (!fs.existsSync(f)) return null;
      try {
        return JSON.parse(fs.readFileSync(f, 'utf8')) as CachedPage;
      } catch {
        return null; // 깨진 캐시는 다시 받는다
      }
    },
    write(pnu, op, page, data) {
      const f = file(pnu, op, page);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      const tmp = `${f}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(data));
      fs.renameSync(tmp, f);
    },
  };
}

/** 캐시에 있는 한 PNU·작업의 모든 페이지 항목(없으면 null = 받지 못함) */
export function readAllPages(cache: RegisterCache, pnu: string, op: HubOp): CachedPage['items'] | null {
  const first = cache.read(pnu, op, 1);
  if (!first) return null;
  const pages = Math.max(1, Math.ceil(first.totalCount / 100));
  const items = [...first.items];
  for (let p = 2; p <= pages; p++) {
    const x = cache.read(pnu, op, p);
    if (!x) return null;
    items.push(...x.items);
  }
  return items;
}

export function cacheFetchedAt(cache: RegisterCache, pnu: string, op: HubOp): string | null {
  return cache.read(pnu, op, 1)?.fetched_at ?? null;
}
