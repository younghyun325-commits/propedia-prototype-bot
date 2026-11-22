/**
 * P42e 서버 함수 안에서 배포 자료 파일 읽기(makeDataLoader의 readLocal). vercel.json `functions["api/mcp.ts"].includeFiles`가
 * public/data의 16개 파일(MCP_DATA_FILES)을 함수에 넣고, Vercel 함수의 작업 폴더(process.cwd())는 저장소 뿌리와 같은 모양이다.
 * 파일이 없으면 null — 그때만 HTTP로 받는다(data.ts). 브라우저 앱은 이 파일을 가져오지 않는다(src/mcp 밖에서 import 없음).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { LocalReader } from './data';

/** root(기본 process.cwd())/public/data/<rel>을 읽는다. 없거나 읽지 못하면 null */
export function publicDataReader(root: string = process.cwd()): LocalReader {
  return (rel) => {
    const p = path.join(root, 'public', 'data', ...rel.split('/'));
    try {
      return fs.readFileSync(p, 'utf8');
    } catch {
      return null;
    }
  };
}
