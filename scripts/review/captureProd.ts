/**
 * P56 1-5 `npm run capture:prod -- --scene <장면 이름> [--base-url <주소>]` — 운영 사이트를 화면 검사 장면 정의 그대로 한 장면만 찍는다.
 * 장면 이름 = 캡처 파일 이름에서 .png를 뺀 것(예: p55-panel-remote-1280 → REVIEW_ONLY=p55). 주소 기본값은 운영 주소.
 * 저장: docs/screens/prod/(git 제외). 보고서는 쓰지 않는다. 장면 정의(첫 방문 팝업 처리·예산 등)는 review:screens 그 단계 그대로.
 */
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { getPublicOrigin } from '../../api/_lib/origin';
import { REVIEW_MODES } from './runner';

/** 장면 이름 → 화면 검사 절(REVIEW_ONLY). 'ds5-1-list-1280' → 'ds5-1'(절 이름이 장면 이름 앞에 '-'와 함께 붙은 것 중 가장 긴 것). DS8: p 절은 지움 */
export function modeOfScene(scene: string): string {
  const s = scene.replace(/\.png$/, '');
  const mode = [...REVIEW_MODES].filter((m) => s.startsWith(`${m}-`)).sort((a, b) => b.length - a.length)[0];
  if (!mode) throw new Error(`장면 이름에서 화면 검사 절을 찾지 못했어요: ${scene}`);
  return mode;
}

/** 운영 캡처는 장면 이름에 폭(-1280)이 붙는다. 없으면 붙인다 */
export const sceneFile = (scene: string): string => {
  const s = scene.replace(/\.png$/, '');
  return /-\d{3,4}$/.test(s) || /-3up$/.test(s) ? s : `${s}-1280`;
};

function main(): void {
  const argv = process.argv.slice(2);
  const get = (n: string) => {
    const i = argv.indexOf(n);
    return i >= 0 ? (argv[i + 1] ?? null) : null;
  };
  const scene = get('--scene');
  if (!scene) throw new Error('사용법: npm run capture:prod -- --scene <장면 이름> [--base-url <주소>]');
  const base = get('--base-url') ?? getPublicOrigin('link');
  const file = sceneFile(scene);
  const mode = modeOfScene(file);
  console.log(`capture:prod ${file} ← ${base} (화면 검사 절 ${mode})`);
  const r = spawnSync(process.execPath, [path.join('node_modules', 'tsx', 'dist', 'cli.mjs'), path.join('scripts', 'review', 'screens.ts'), '--base-url', base, '--scene', file], {
    stdio: 'inherit',
    env: { ...process.env, REVIEW_ONLY: mode },
  });
  console.log(`저장 위치: docs/screens/prod/${file}.png`);
  process.exit(r.status ?? 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    main();
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}
