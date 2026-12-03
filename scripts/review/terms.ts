/**
 * P20 C-2 `npm run review:terms` — tests/review-terms.test.tsx를 쓰기 모드(REVIEW_TERMS_WRITE=1)로 돌려 docs/review/TERMS.md를 만든다.
 * 화면을 실제로 렌더해 센다. 문구는 바꾸지 않는다(보고만). OS에 상관없이 돌도록 vitest를 node로 직접 부른다.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();
const r = spawnSync(process.execPath, [path.join(root, 'node_modules', 'vitest', 'vitest.mjs'), 'run', 'tests/review-terms.test.tsx'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, REVIEW_TERMS_WRITE: '1' },
});
if (r.status !== 0) process.exit(r.status ?? 1);
console.log('→ docs/review/TERMS.md');
