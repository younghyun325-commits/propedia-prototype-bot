/**
 * HF1 `npm run check:functions` — Vercel 서버 함수 수 검사(prebuild 맨 앞·check:deploy, D417).
 * 세는 것: api/ 아래(하위 폴더 포함) .ts·.js·.mjs 중 경로 어느 칸도 `_`·`.`로 시작하지 않는 파일(.d.ts 제외) = Vercel이 함수로 만드는 파일.
 * Hobby 한도는 12개, 이 검사는 여유 2개를 두고 10개를 넘으면 실패한다(새 API는 api/_routes + api/gateway.ts 표 한 줄).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const HOBBY_FUNCTION_LIMIT = 12;
/** 검사 상한(한도 12 − 여유 2, D417) */
export const FUNCTION_COUNT_GUARD = 10;
export const FUNCTION_COUNT_MESSAGE = 'Vercel Hobby는 서버 함수 12개까지입니다. 새 API는 api/_routes에 추가하고 api/gateway.ts 표에 한 줄만 넣으세요.';

const isFunctionFile = (name: string) => /\.(ts|js|mjs)$/.test(name) && !name.endsWith('.d.ts');
const hidden = (name: string) => name.startsWith('_') || name.startsWith('.');

/** api/ 아래 함수 파일(저장소 기준 상대 경로, / 구분, 정렬) */
export function apiFunctionFiles(root = ROOT): string[] {
  const api = path.join(root, 'api');
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (hidden(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (isFunctionFile(e.name)) out.push(path.relative(root, p).split(path.sep).join('/'));
    }
  };
  if (fs.existsSync(api)) walk(api);
  return out.sort();
}

export function checkFunctionCount(root = ROOT): { ok: boolean; count: number; files: string[]; line: string } {
  const files = apiFunctionFiles(root);
  const ok = files.length <= FUNCTION_COUNT_GUARD;
  const line = ok
    ? `check:functions 통과: 서버 함수 ${files.length}개(Hobby 한도 ${HOBBY_FUNCTION_LIMIT}, 검사 상한 ${FUNCTION_COUNT_GUARD})`
    : `check:functions 실패: 서버 함수 ${files.length}개(검사 상한 ${FUNCTION_COUNT_GUARD}). ${FUNCTION_COUNT_MESSAGE}`;
  return { ok, count: files.length, files, line };
}

function main() {
  const r = checkFunctionCount();
  console.log(r.line);
  if (!r.ok) {
    for (const f of r.files) console.log(`  ${f}`);
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
