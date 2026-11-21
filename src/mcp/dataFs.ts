/**
 * P41 테스트·npm run mcp:smoke용: 배포 자료(public/data)를 디스크에서 읽는다(서버 함수 묶음에는 넣지 않는다 — entry.ts는 http만).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { LinkCountData } from '../domain/linkCount';
import { assembleData, todaySeoul } from './data';

export function fsDataLoader(root: string, today?: string): () => Promise<LinkCountData> {
  let p: Promise<LinkCountData> | null = null;
  return () => {
    if (!p) p = assembleData(async (rel) => JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', ...rel.split('/')), 'utf8')), today ?? todaySeoul());
    return p;
  };
}
