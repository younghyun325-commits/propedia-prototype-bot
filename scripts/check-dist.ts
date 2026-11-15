/**
 * P11 C-1 운영 빌드(dist/) 검사. npm run build 뒤에 npm run check:dist.
 * 다음이 dist에 있으면 실패(exit 1):
 *   - /dev 화면 코드(라우트 경로 문자열 '/dev/rules' 등, 개발 데이터 경로 '/data/dev/')
 *   - evals/*.json 내용·이름(price_backtest, estimate_selection_log, goldset)
 *   - data-src/manual/ 파일(GIS 건물 SHP·공시가격 압축·사람 검수 양식 gosi-review.yaml 등)
 *   - 사람 검수 파일(*.yaml·*.csv)과 원자료 표식
 * 문자열 검색만 한다(파일을 고치지 않는다).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();

/** dist 파일 내용에 있으면 안 되는 문자열 */
export const FORBIDDEN_CONTENT: { needle: string; why: string }[] = [
  ...[
    '/dev/rules',
    '/dev/calc',
    '/dev/data',
    '/dev/complexes',
    '/dev/goldset',
    '/dev/estimates',
    '/dev/gosi',
  ].map((n) => ({ needle: n, why: '/dev 화면 라우트' })),
  { needle: '/data/dev/', why: '개발 서버 전용 데이터 경로' },
  { needle: 'price_backtest', why: 'evals 백테스트 결과' },
  { needle: 'estimate_selection_log', why: 'evals 설정 선택 기록' },
  { needle: 'human_checked', why: 'evals 골드셋' },
  // gosi-review.yaml은 gosi.json review.file에 경로 문자열로만 나온다(내용 아님). 파일 자체는 FORBIDDEN_FILES가 막는다
  { needle: 'decision: accept', why: '사람 검수 양식 내용(gosi-review.yaml)' },
  { needle: 'AL_D010_11', why: 'data-src/manual GIS 건물 파일' },
  { needle: 'CO_AP_PRC', why: 'data-src/manual 공시가격 파일' },
];

/** dist에 있으면 안 되는 파일 이름 패턴 */
export const FORBIDDEN_FILES: { re: RegExp; why: string }[] = [
  { re: /\.(ya?ml|csv|shp|dbf|shx|prj|cpg|zip|txt)$/i, why: '사람 관리·원자료 파일 형식' },
  { re: /(^|[\\/])evals([\\/]|$)/, why: 'evals 폴더' },
  { re: /(^|[\\/])data[\\/]dev([\\/]|$)/, why: '개발 데이터 폴더' },
  { re: /(price_backtest|estimate_selection_log|goldset|gosi-review)/i, why: '검수·평가 파일' },
];

export interface DistHit {
  file: string;
  why: string;
  needle?: string;
}

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.isFile()) out.push(p);
  }
  return out;
}

/** dir(보통 dist) 검사. 텍스트 파일(js·css·html·json·svg·map)만 내용 검색 */
export function checkDist(dir: string): DistHit[] {
  const hits: DistHit[] = [];
  for (const f of walk(dir)) {
    const rel = path.relative(dir, f);
    for (const x of FORBIDDEN_FILES) if (x.re.test(rel)) hits.push({ file: rel, why: x.why });
    if (!/\.(js|mjs|css|html|json|svg|map|webmanifest)$/i.test(f)) continue;
    const text = fs.readFileSync(f, 'utf8');
    for (const x of FORBIDDEN_CONTENT)
      if (text.includes(x.needle)) hits.push({ file: rel, why: x.why, needle: x.needle });
  }
  return hits;
}

function main() {
  const dist = path.join(ROOT, 'dist');
  if (!fs.existsSync(dist)) {
    console.error('dist/가 없어요. npm run build 먼저 실행하세요.');
    process.exit(1);
  }
  const hits = checkDist(dist);
  const files = walk(dist).length;
  if (hits.length) {
    console.error(`check:dist 실패: ${hits.length}건`);
    for (const h of hits)
      console.error(`  ${h.file}: ${h.why}${h.needle ? ` ('${h.needle}')` : ''}`);
    process.exit(1);
  }
  console.log(
    `check:dist 통과: dist 파일 ${files}개에 /dev 화면·evals·data-src/manual·검수 파일 없음`,
  );
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) main();
