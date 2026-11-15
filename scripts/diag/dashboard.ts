/**
 * P11 B-1 지도 대시보드 저장소 찾기·주소 받는 방식 확인(읽기 전용, 대시보드 저장소를 고치지 않는다)
 *   npm run diag:dashboard
 *
 * 찾는 순서(처음 찾은 것이 기준 저장소):
 *   1. 환경변수 DASHBOARD_REPO_DIR
 *   2. ../propedia-prototype-revised
 *   3. ../propedia-prototype
 *   4. PRETOTYPE_DIR 또는 ../propedia-pretotype-main
 * 위 이름과 다르지만 비슷한 폴더(../propedia-prototype*)는 '추가 발견'으로만 보고한다.
 * 보고: git remote 저장소 이름, 마지막 커밋 해시·날짜, 주소 조회 화면 파일, URL 파라미터 처리 코드, 주소 해석 정규식.
 * 네트워크를 쓰지 않는다(운영 사이트 대조는 사람이 한 번만 하고 결과를 CLAUDE.md에 적었다).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ADDRESS_PARAM, LOOKUP_PATH } from '../../src/config/dashboard';

const ROOT = process.cwd();
const PARENT = path.dirname(ROOT);

export interface RepoCandidate {
  label: string;
  dir: string;
}

export function candidateDirs(env: NodeJS.ProcessEnv, parent: string): RepoCandidate[] {
  const out: RepoCandidate[] = [];
  if (env.DASHBOARD_REPO_DIR)
    out.push({ label: '1 DASHBOARD_REPO_DIR', dir: path.resolve(env.DASHBOARD_REPO_DIR) });
  out.push({
    label: '2 ../propedia-prototype-revised',
    dir: path.join(parent, 'propedia-prototype-revised'),
  });
  out.push({ label: '3 ../propedia-prototype', dir: path.join(parent, 'propedia-prototype') });
  out.push({
    label: env.PRETOTYPE_DIR ? '4 PRETOTYPE_DIR' : '4 ../propedia-pretotype-main',
    dir: env.PRETOTYPE_DIR
      ? path.resolve(env.PRETOTYPE_DIR)
      : path.join(parent, 'propedia-pretotype-main'),
  });
  return out;
}

/** lookup.js에서 qs('이름') 호출을 찾는다 */
export function lookupParams(js: string): string[] {
  return [...new Set([...js.matchAll(/qs\(\s*['"]([a-zA-Z_]+)['"]\s*\)/g)].map((m) => m[1]!))];
}

/** 지도 화면 URL 상태 키(web/src/state/url.ts URL_KEYS) */
export function mapUrlKeys(ts: string): string[] {
  const m = /URL_KEYS\s*=\s*\[([^\]]*)\]/.exec(ts);
  return m ? [...m[1]!.matchAll(/'([^']+)'/g)].map((x) => x[1]!) : [];
}

const git = (dir: string, args: string[]) => {
  try {
    return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
};
const readIf = (f: string) =>
  fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : null;

function report(c: RepoCandidate) {
  const remote = git(c.dir, ['remote', '-v']).split('\n')[0] ?? '';
  const name = /([^/:]+\/[^/\s]+?)(\.git)?\s/.exec(remote)?.[1] ?? '(remote 없음)';
  const last = git(c.dir, ['log', '-1', '--format=%H %ci']) || '(커밋 없음)';
  const pub = path.join(c.dir, 'public');
  const screens = fs.existsSync(pub) ? fs.readdirSync(pub).filter((f) => f.endsWith('.html')) : [];
  const lookupJs = readIf(path.join(pub, 'assets', 'lookup.js'));
  const urlTs = readIf(path.join(c.dir, 'web', 'src', 'state', 'url.ts'));
  const addressPy = readIf(path.join(c.dir, 'core', 'address.py'));
  console.log(`\n■ ${c.label}: ${c.dir}`);
  console.log(`  저장소 ${name} · 마지막 커밋 ${last}`);
  console.log(
    `  조회 화면 파일: ${screens.join(', ') || '없음'}${fs.existsSync(path.join(pub, 'map')) ? ' · map/ (지도 화면)' : ''}`,
  );
  console.log(
    `  lookup.js 파라미터: ${lookupJs ? lookupParams(lookupJs).join(', ') : '파일 없음'}`,
  );
  console.log(
    `  지도 URL 키(web/src/state/url.ts): ${urlTs ? mapUrlKeys(urlTs).join(', ') : '파일 없음'}`,
  );
  const re = addressPy ? /JIBUN_RE = re\.compile\(([\s\S]*?)\)\n/.exec(addressPy)?.[1] : null;
  console.log(`  주소 해석 JIBUN_RE: ${re ? re.replace(/\s+/g, ' ') : '없음'}`);
  return { lookupJs, urlTs, addressPy };
}

function main() {
  const cands = candidateDirs(process.env, PARENT);
  const found = cands.filter((c) => fs.existsSync(c.dir));
  const named = new Set(found.map((c) => path.resolve(c.dir)));
  const extra = fs
    .readdirSync(PARENT)
    .filter((f) => /^propedia-prot/i.test(f) && f !== path.basename(ROOT))
    .map((f) => path.join(PARENT, f))
    .filter((d) => !named.has(path.resolve(d)) && fs.statSync(d).isDirectory());
  console.log(
    '찾는 순서:',
    cands.map((c) => `${c.label}${fs.existsSync(c.dir) ? ' (있음)' : ''}`).join(' → '),
  );
  if (!found.length) {
    console.log('대시보드 저장소를 찾지 못했어요. DASHBOARD_REPO_DIR을 지정하세요.');
    return;
  }
  const base = found[0]!;
  console.log(`기준 저장소: ${base.dir}`);
  const reports = found.map((c) => ({ c, r: report(c) }));
  for (const d of extra) {
    console.log(`\n(추가 발견, 목록의 이름과 달라 기준 후보에서 뺌)`);
    reports.push({ c: { label: '추가', dir: d }, r: report({ label: '추가 발견', dir: d }) });
  }
  if (reports.length > 1) {
    const b = reports[0]!.r;
    for (const { c, r } of reports.slice(1))
      console.log(
        `\n비교 ${path.basename(c.dir)} ↔ ${path.basename(base.dir)}: lookup.js ${r.lookupJs === b.lookupJs ? '같음' : '다름'} · url.ts ${r.urlTs === b.urlTs ? '같음' : '다름'} · address.py ${r.addressPy === b.addressPy ? '같음' : '다름'}(줄바꿈 무시)`,
      );
  }
  console.log(`\n이 앱 설정(src/config/dashboard.ts): ${LOOKUP_PATH}?${ADDRESS_PARAM}=<지번 주소>`);
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) main();
