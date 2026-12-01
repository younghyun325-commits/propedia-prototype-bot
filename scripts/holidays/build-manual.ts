/**
 * A11a-1 D `npm run build:holidays-manual` — data-src/holidays-manual.yaml 검사 → src/data/calls/holidays-manual.json. 네트워크 없음, 실행 시각 없음.
 * 검사 실패면 아무것도 쓰지 않는다. `-- --check`면 쓰지 않고 지금 JSON이 같은지만.
 */
import fs from 'node:fs';
import { ROOT } from '../lib/env';
import { MANUAL_JSON, manualJson, manualProblems, readManualYaml } from './manual';

const m = readManualYaml(ROOT);
const problems = manualProblems(m);
if (problems.length) {
  console.error(`build:holidays-manual 실패:\n  ${problems.join('\n  ')}`);
  process.exitCode = 1;
} else {
  const text = manualJson(m);
  const file = MANUAL_JSON(ROOT);
  if (process.argv.includes('--check')) {
    const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text;
    console.log(same ? 'build:holidays-manual --check 통과' : 'holidays-manual.json이 yaml과 달라요 — npm run build:holidays-manual');
    if (!same) process.exitCode = 1;
  } else {
    fs.writeFileSync(file, text);
    console.log(`build:holidays-manual: ${m.days.length}일(${m.status}) · 비워 둔 항목 ${m.missing.length}줄`);
  }
}
