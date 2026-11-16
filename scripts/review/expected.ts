/**
 * P19 G-2 `npm run review:expected` — tests/review-expected.test.tsx를 쓰기 모드(REVIEW_EXPECTED_WRITE=1)로 돌려
 * docs/review/expected.json과 REVIEW_CHECKLIST.md의 기대값 표를 다시 만든다. 화면을 실제로 렌더해 뽑으므로 손으로 넣지 않는다.
 * OS에 상관없이 돌도록 vitest를 node로 직접 부른다(env 문법 없음).
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();
const r = spawnSync(
  process.execPath,
  [path.join(root, 'node_modules', 'vitest', 'vitest.mjs'), 'run', 'tests/review-expected.test.tsx'],
  { cwd: root, stdio: 'inherit', env: { ...process.env, REVIEW_EXPECTED_WRITE: '1' } },
);
if (r.status !== 0) {
  console.error('review:expected 실패');
  process.exit(r.status ?? 1);
}
console.log('→ docs/review/expected.json, REVIEW_CHECKLIST.md 기대값 표를 갱신했어요');
