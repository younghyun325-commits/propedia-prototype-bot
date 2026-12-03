/**
 * P19 G-2 `npm run review:expected` — tests/review-expected.test.tsx를 쓰기 모드(REVIEW_EXPECTED_WRITE=1)로 돌려
 * docs/review/expected.json과 REVIEW_CHECKLIST.md의 기대값 표를 다시 만든다. 화면을 실제로 렌더해 뽑으므로 손으로 넣지 않는다.
 * P24 `-- --check`: 파일을 고치지 않고 지금 화면 값이 expected.json과 같은지만 본다. 다르면 어느 항목인지 출력하고 실패한다
 *   (항목 이름 label이 바뀐 것은 차이로 보지 않는다 — 화면·key·값만 비교).
 * OS에 상관없이 돌도록 vitest를 node로 직접 부른다(env 문법 없음).
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();
const check = process.argv.includes('--check');
const env: NodeJS.ProcessEnv = { ...process.env };
if (check) delete env.REVIEW_EXPECTED_WRITE;
else env.REVIEW_EXPECTED_WRITE = '1';
const r = spawnSync(
  process.execPath,
  [path.join(root, 'node_modules', 'vitest', 'vitest.mjs'), 'run', 'tests/review-expected.test.tsx'],
  { cwd: root, stdio: 'inherit', env },
);
if (r.status !== 0) {
  console.error(
    check
      ? 'review:expected --check 실패: 화면 값이 docs/review/expected.json과 달라요(위 차이 목록). 의도한 변화면 npm run review:expected로 갱신하세요.'
      : 'review:expected 실패',
  );
  process.exit(r.status ?? 1);
}
console.log(
  check
    ? '→ review:expected --check 통과: 화면 값이 docs/review/expected.json과 같아요(파일은 고치지 않음)'
    : '→ docs/review/expected.json, REVIEW_CHECKLIST.md 기대값 표를 갱신했어요',
);
