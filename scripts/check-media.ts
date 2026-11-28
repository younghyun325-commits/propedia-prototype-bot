/**
 * P57 `npm run check:media` — 조감도(data-src/manual/renderings.yaml)·평면도(data-src/manual/floorplans.yaml) 기록을 함께 검사(파일을 고치지 않음, verify 단계).
 * 조감도는 future:check와 같은 검사(scripts/future/validate.ts — 권리 3단계·이미지 파일·P57 Claude 기록 규칙)에서 renderings.yaml 문제만,
 * 평면도는 scripts/media/floorplans.ts. 결과 파일 public/data/gangnam/complex-floorplans.json이 YAML과 같은지도 본다(build:floorplans가 만듦).
 * 실패하면 문제 목록을 출력하고 exit 1. 네트워크 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { futurePaths, readValidateInput, todaySeoul } from './future/io';
import { validateFuture } from './future/validate';
import { checkFloorplans, floorplansFile, floorplansFileText } from './media/floorplans';
import { areasLookup, listImages, mediaPaths, readYaml } from './media/io';

export interface MediaCheck {
  ok: boolean;
  lines: string[];
  problems: string[];
}

export function checkMedia(root = process.cwd(), today = todaySeoul()): MediaCheck {
  const p = mediaPaths(root);
  const v = validateFuture(readValidateInput(futurePaths(root), today));
  const rendErrors = v.errors.filter((e) => e.startsWith('renderings.yaml') || e.startsWith('public/renderings/'));
  const fp = checkFloorplans({ raw: readYaml(p.floorplans), areasOf: areasLookup(root), imageFiles: listImages(p.floorplanImages), today });
  const problems = [...rendErrors, ...fp.errors];
  if (!fp.errors.length) {
    const want = floorplansFileText(floorplansFile(fp.floorplans));
    if (!fs.existsSync(p.floorplansOut)) problems.push(`${path.relative(root, p.floorplansOut)}이 없어요(npm run build:floorplans)`);
    else if (fs.readFileSync(p.floorplansOut, 'utf8') !== want) problems.push(`${path.relative(root, p.floorplansOut)}이 floorplans.yaml과 달라요(npm run build:floorplans)`);
  }
  const claude = v.renderings.filter((r) => r.added_by === 'claude');
  const lines = [
    `check:media — 조감도 기록 ${v.renderings.length}건(Claude가 넣은 확인 전 ${claude.filter((r) => !r.confirmed).length}건) · 평면도 기록 ${fp.floorplans.length}건`,
  ];
  return { ok: problems.length === 0, lines, problems };
}

function main(): void {
  const r = checkMedia();
  for (const l of r.lines) console.log(l);
  if (!r.ok) {
    console.log(`문제 ${r.problems.length}건:\n- ${r.problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log('check:media 통과');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
