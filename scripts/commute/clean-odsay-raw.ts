/**
 * A03b L-3 `npm run clean:odsay-raw -- --yes` — 오디세이 시험 원문(data-src/raw/odsay/, git 제외)을 지운다. 영현 님 지시가 있을 때만 `--yes`로 돌린다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/env';
import { ODSAY_RAW } from './fetch-odsay';

function main(): number {
  const dir = ODSAY_RAW(ROOT);
  if (!fs.existsSync(dir)) {
    console.log('clean:odsay-raw: 지울 원문이 없어요.');
    return 0;
  }
  const files = fs.readdirSync(dir, { recursive: true }).length;
  if (!process.argv.includes('--yes')) {
    console.log(`clean:odsay-raw: ${path.relative(ROOT, dir)} 안 ${files}개 — 지우려면 -- --yes(영현 님 지시 때만).`);
    return 0;
  }
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`clean:odsay-raw: ${files}개를 지웠어요.`);
  return 0;
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) process.exitCode = main();
