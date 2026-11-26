/**
 * P57 `npm run build:floorplans` — data-src/manual/floorplans.yaml 검사 → public/data/gangnam/complex-floorplans.json(predev·prebuild에서 자동).
 * 단지 카드 '평형 정보'를 펼칠 때만 받는다(첫 화면 요청 0). 실패하면 아무것도 쓰지 않고 exit 1. 실행 시각 없음(같은 입력이면 같은 파일). 네트워크 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkFloorplans, floorplansFile, floorplansFileText } from './media/floorplans';
import { areasLookup, listImages, mediaPaths, readYaml } from './media/io';

export function buildFloorplans(root = process.cwd()): { ok: boolean; count: number; errors: string[] } {
  const p = mediaPaths(root);
  const fp = checkFloorplans({ raw: readYaml(p.floorplans), areasOf: areasLookup(root), imageFiles: listImages(p.floorplanImages) });
  if (fp.errors.length) return { ok: false, count: 0, errors: fp.errors };
  const text = floorplansFileText(floorplansFile(fp.floorplans));
  if (!fs.existsSync(p.floorplansOut) || fs.readFileSync(p.floorplansOut, 'utf8') !== text) fs.writeFileSync(p.floorplansOut, text);
  return { ok: true, count: fp.floorplans.length, errors: [] };
}

function main(): void {
  const r = buildFloorplans();
  if (!r.ok) {
    console.error(`build:floorplans 실패 — floorplans.yaml 문제 ${r.errors.length}건\n- ${r.errors.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`build:floorplans: 평면도 기록 ${r.count}건 → public/data/gangnam/complex-floorplans.json`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
