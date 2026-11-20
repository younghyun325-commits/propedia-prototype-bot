/**
 * P33 B-5 `npm run report:colors` → docs/plan/P33-color-table.md(3D 건물 색 후보 표). 내용은 src/lib/colorTable.ts 함수 결과 그대로.
 * `-- --check`면 파일을 고치지 않고 다르면 실패.
 */
import fs from 'node:fs';
import path from 'node:path';
import { colorTableMarkdown } from '../../src/lib/colorTable';

const FILE = path.join(process.cwd(), 'docs', 'plan', 'P33-color-table.md');
const md = colorTableMarkdown();
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '';
  if (cur !== md) {
    console.error('docs/plan/P33-color-table.md가 colors.ts와 달라요. npm run report:colors로 다시 만드세요.');
    process.exit(1);
  }
  console.log('P33-color-table.md 같음');
} else {
  fs.writeFileSync(FILE, md, 'utf8');
  console.log(`docs/plan/P33-color-table.md (${md.split('\n').length}줄)`);
}
