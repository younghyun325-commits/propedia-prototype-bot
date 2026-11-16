/**
 * P19 E `npm run report:data` — docs/DATA_ASOF.md(데이터 기준일·현황). 네트워크 없음, public/data·evals를 읽기만 한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { buildDataStatus, dataStatusMarkdown } from './dataStatus';

const root = process.cwd();
const s = buildDataStatus(root);
const out = path.join(root, 'docs', 'DATA_ASOF.md');
fs.writeFileSync(out, dataStatusMarkdown(s), 'utf8');
console.log(
  `→ ${path.relative(root, out)}: 자료 파일 ${s.files.length}줄, 규칙 검증 ${s.rules.verified}/${s.rules.total}, 꺼 둔 기능 ${s.disabled.length}개`,
);
