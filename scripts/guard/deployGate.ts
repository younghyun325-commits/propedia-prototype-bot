/**
 * A01 C-2 배포 잠금. 이 저장소(`propedia-prototype-bot`)는 새 배포 환경 관문 **H-63**이 확인(confirmed)되기 전에는 배포하지 않는다.
 * Vercel CLI로 배포·`--prod`·`env pull`·`link`를 하는 npm 스크립트·코드는 맨 앞에서 이 확인을 거쳐야 한다(tests/pivot/deploy-lock.test.ts가 본다).
 *  - npm 스크립트: `npm run deploy:guard && vercel …`
 *  - 코드: `assertDeployAllowed()`를 먼저 부른다.
 * A01 시점에 그런 스크립트는 없다(원본에도 Vercel CLI를 부르는 스크립트는 없었고, 배포는 git push → Vercel 자동이었다).
 * H-63 confirmed 판정은 data-src/release-gates.yaml에서 읽는다(사람만 바꿈).
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readGates, type Gate } from '../check-release';

export const DEPLOY_GATE_ID = 'H-63';
export const DEPLOY_BLOCKED_TEXT = 'H-63(새 배포 환경) 확인 전에는 배포하지 않습니다';

/** 순수: 관문 목록에서 배포가 허락됐는지(H-63이 confirmed일 때만) */
export function deployAllowed(gates: readonly Gate[]): boolean {
  return gates.find((g) => g.id === DEPLOY_GATE_ID)?.status === 'confirmed';
}

/** 허락되지 않았으면 안내를 출력하고 종료 코드 1로 끝낸다 */
export function assertDeployAllowed(root: string = process.cwd()): void {
  let ok: boolean;
  try {
    ok = deployAllowed(readGates(path.join(root, 'data-src', 'release-gates.yaml')));
  } catch {
    ok = false; // 관문 파일을 못 읽으면 막는다
  }
  if (!ok) {
    console.error(DEPLOY_BLOCKED_TEXT);
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  assertDeployAllowed();
  console.log(`${DEPLOY_GATE_ID} 확인됨 — 배포 잠금 통과`);
}
