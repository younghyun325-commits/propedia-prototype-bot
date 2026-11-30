/** A02 0-6 `npm run review:screens-map` → docs/pivot/screens-map.md(scripts/review/quickRoutes.ts SCREENS_MAP 그대로). 네트워크 없음 */
import fs from 'node:fs';
import path from 'node:path';
import { screensMapMarkdown } from './quickRoutes';

const out = path.join(process.cwd(), 'docs', 'pivot', 'screens-map.md');
const md = screensMapMarkdown();
if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== md) fs.writeFileSync(out, md);
console.log(`review:screens-map → ${path.relative(process.cwd(), out)}`);
