/**
 * P8 B 계획·사업 고시 근거 가져오기
 *   npm run import:gosi            (PRETOTYPE_DIR → ../propedia-pretotype-main → ../propedia-pretotype 순서로 찾는다)
 *
 * 프로토타입(propedia-pretotype)이 이미 추출·검증한 결과를 public/data/gangnam/gosi.json으로 옮기기만 한다.
 *   - extractions/D*.json: 문서·항목·사업(이름·기한·관련 이력)
 *   - seed/bjd_codes.csv: 법정동·지역생활권(범위 펼치기)
 *   - seed/stage_templates.yaml: 단계 이름표(sub_stage_code → title)
 *   - db/propedia.db(읽기 전용): 검증 결과(evidence_ok), 사업 단계·트랙·법정동, 근거 확인된 수치, 필지 목록, 문서 출처 URL.
 *     좌표 열(lat·lon·coord_source), pages(쪽 이미지), review_queue는 읽지 않는다.
 * 문서를 다시 읽거나 새로 추출하지 않는다. 외부 API를 부르지 않는다. fetch:gangnam 체인에 넣지 않는다(외부 저장소 의존).
 * 프로토타입 저장소를 못 찾으면 아무것도 바꾸지 않고 건너뛴다(exit 0).
 * DB를 읽는 데 Node 22.5 이상의 내장 node:sqlite를 쓴다(이 스크립트만, 앱 런타임과 무관). 시작할 때 버전을 확인한다.
 * P9 A-3: data-src/manual/gosi-review.yaml(사람 검수 양식)이 있으면 읽어 accept 항목을 items[]로 올린다.
 *         review_queue는 applicability_rules 행의 사유·제안 값만, pages는 image_url(경로 문자열)만 읽는다.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import YAML from 'yaml';
import { GosiFileSchema, deadlineState } from '../src/data/gosi';
import { ComplexesFileSchema } from '../src/data/gangnam';
import { commitOutputs } from './lib/atomic';
import { mergeInboxIntoGosi } from './future/gosiFeed';
import { futurePaths } from './future/io';
import { InboxSchema } from './future/schema';
import {
  findCoordKeys,
  transformGosi,
  type BjdRow,
  type Extraction,
  type PrototypeDb,
  type StageLabel,
} from './gosi/transform';

const ROOT = process.cwd();
export const GOSI_OUT = path.join(ROOT, 'public', 'data', 'gangnam', 'gosi.json');
const INBOX_FILE = futurePaths(ROOT).inbox;
export const GOSI_GZIP_MAX = 150 * 1024;

/** 프로토타입 저장소 찾기: PRETOTYPE_DIR → ../propedia-pretotype-main → ../propedia-pretotype. 없으면 null */
export function findPretotypeDir(
  env: Record<string, string | undefined>,
  root: string,
  isDir: (p: string) => boolean = (p) => fs.existsSync(p) && fs.statSync(p).isDirectory(),
): string | null {
  const cands = [
    env.PRETOTYPE_DIR ? path.resolve(root, env.PRETOTYPE_DIR) : null,
    path.resolve(root, '..', 'propedia-pretotype-main'),
    path.resolve(root, '..', 'propedia-pretotype'),
  ].filter((x): x is string => !!x);
  return cands.find((c) => isDir(c) && isDir(path.join(c, 'extractions'))) ?? null;
}

/** 아주 작은 CSV 읽기(seed/bjd_codes.csv: 따옴표·쉼표 든 값 없음, BOM 있음) */
export function parseBjdCsv(text: string): BjdRow[] {
  const lines = text
    .slice(text.charCodeAt(0) === 0xfeff ? 1 : 0)
    .split(/\r?\n/)
    .filter((l) => l.trim());
  const head = lines[0]!.split(',');
  const ix = (k: string) => {
    const i = head.indexOf(k);
    if (i < 0) throw new Error(`bjd_codes.csv에 ${k} 열이 없어요`);
    return i;
  };
  const [c, n, s] = [ix('bjd_code'), ix('dong_name'), ix('saenghwal')];
  return lines.slice(1).map((l) => {
    const f = l.split(',');
    return { bjd_code: f[c]!, dong_name: f[n]!, saenghwal: f[s] ? f[s]! : null };
  });
}

/** seed/stage_templates.yaml(문서 여러 개) → 이름표 */
export function parseStageTemplates(text: string): StageLabel[] {
  const out: StageLabel[] = [];
  for (const doc of YAML.parseAllDocuments(text)) {
    const v = doc.toJS() as {
      project_type?: string;
      stages?: { code?: string; sub_stage_code?: string; title?: string }[];
    } | null;
    if (!v?.project_type || !Array.isArray(v.stages)) continue;
    for (const st of v.stages) {
      const code = st.code ?? st.sub_stage_code;
      if (code && st.title) out.push({ project_type: v.project_type, code, title: st.title });
    }
  }
  return out;
}

interface SqliteDb {
  prepare(sql: string): { all(...a: unknown[]): Record<string, unknown>[] };
  close(): void;
}

async function readDb(file: string): Promise<PrototypeDb> {
  const { DatabaseSync } = (await import('node:sqlite')) as unknown as {
    DatabaseSync: new (f: string, o: { readOnly: boolean }) => SqliteDb;
  };
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const q = (sql: string) => db.prepare(sql).all();
    const str = (v: unknown) => (v === null || v === undefined ? null : String(v));
    const meta = q(`SELECT value FROM meta WHERE key = 'build_at'`);
    return {
      build_at: str(meta[0]?.value),
      documents: q(
        `SELECT d.doc_id, d.short_title, d.source_url, s.name AS source_name
           FROM documents d LEFT JOIN sources s ON s.id = d.source_id`,
      ).map((r) => ({
        doc_id: String(r.doc_id),
        short_title: str(r.short_title),
        source_url: str(r.source_url),
        source_name: str(r.source_name),
      })),
      evidence_ok: Object.fromEntries(
        q(`SELECT item_key, evidence_ok FROM applicability_rules`).map((r) => [
          String(r.item_key),
          Number(r.evidence_ok) === 1,
        ]),
      ),
      // 좌표 열(lat, lon, coord_source)은 고르지 않는다
      projects: q(
        `SELECT p.project_key, p.track, p.bjd_code, p.sub_stage_code, p.stage_as_of, p.sub_status,
                p.stage_note, d.doc_id AS stage_doc_id
           FROM projects p LEFT JOIN documents d ON d.id = p.stage_source_doc_id`,
      ).map((r) => ({
        project_key: String(r.project_key),
        track: String(r.track),
        bjd_code: String(r.bjd_code),
        sub_stage_code: String(r.sub_stage_code),
        stage_as_of: String(r.stage_as_of),
        stage_doc_id: str(r.stage_doc_id),
        sub_status: str(r.sub_status),
        stage_note: str(r.stage_note),
      })),
      facts: q(
        `SELECT p.project_key, f.seq, f.label, f.value, f.unit, f.evidence, f.evidence_ok, f.pdf_page
           FROM project_facts f JOIN projects p ON p.id = f.project_id`,
      ).map((r) => ({
        project_key: String(r.project_key),
        seq: Number(r.seq),
        label: String(r.label),
        value: str(r.value),
        unit: str(r.unit),
        evidence: String(r.evidence),
        evidence_ok: Number(r.evidence_ok) === 1,
        pdf_page: r.pdf_page === null ? null : Number(r.pdf_page),
      })),
      parcels: q(
        `SELECT p.project_key, pp.pnu, pp.basis, pp.verified
           FROM project_parcels pp JOIN projects p ON p.id = pp.project_id`,
      ).map((r) => ({
        project_key: String(r.project_key),
        pnu: String(r.pnu),
        basis: String(r.basis),
        verified: Number(r.verified) === 1,
      })),
      // P9 A-3 검수 목록(항목 쪽만). 좌표·이미지 없음
      review_queue: q(
        `SELECT ref_key, item_type, title, reason, proposed FROM review_queue
          WHERE ref_table = 'applicability_rules'`,
      ).map((r) => ({
        ref_key: String(r.ref_key),
        item_type: String(r.item_type),
        title: String(r.title),
        reason: String(r.reason),
        proposed: str(r.proposed),
      })),
      // 쪽 이미지 경로 문자열만(이미지·본문 text 열은 읽지 않는다)
      page_paths: Object.fromEntries(
        q(
          `SELECT d.doc_id, pg.pdf_page, pg.image_url
             FROM pages pg JOIN documents d ON d.id = pg.document_id`,
        ).map((r) => [`${String(r.doc_id)}:${Number(r.pdf_page)}`, String(r.image_url)]),
      ),
    };
  } finally {
    db.close();
  }
}

function gitCommit(dir: string): string | null {
  try {
    return (
      execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() || null
    );
  } catch {
    return null;
  }
}

/** 오늘(서울) YYYY-MM-DD */
function todaySeoul(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
}

/** P9 A-7 이 스크립트만 node:sqlite(Node 22.5+)가 필요하다. 앱 빌드·실행과 무관. 미달이면 사유 문자열 */
export const NODE_MIN_FOR_GOSI = '22.5.0';
export function nodeVersionProblem(version: string): string | null {
  const [a = 0, b = 0] = version.replace(/^v/, '').split('.').map(Number);
  if (a > 22 || (a === 22 && b >= 5)) return null;
  return `import:gosi는 프로토타입 DB를 읽는 데 Node 내장 node:sqlite를 써서 Node ${NODE_MIN_FOR_GOSI} 이상이 필요해요(지금 ${version}). 앱 빌드·실행(npm run build)은 이 스크립트와 무관해요.`;
}

export const GOSI_REVIEW_FILE = path.join(ROOT, 'data-src', 'manual', 'gosi-review.yaml');

async function main() {
  const nodeProblem = nodeVersionProblem(process.versions.node);
  if (nodeProblem) {
    console.error(nodeProblem);
    process.exit(1);
  }
  const dir = findPretotypeDir(process.env, ROOT);
  if (!dir) {
    console.warn(
      '프로토타입 저장소를 찾지 못해 건너뛰어요(PRETOTYPE_DIR 환경변수로 경로를 지정하세요). gosi.json은 바꾸지 않았어요.',
    );
    return;
  }
  const exDir = path.join(dir, 'extractions');
  const exFiles = fs
    .readdirSync(exDir)
    .filter((f) => /^D\d+\.json$/.test(f))
    .sort((a, b) => Number(a.slice(1, -5)) - Number(b.slice(1, -5)));
  const seedFiles = fs.readdirSync(path.join(dir, 'seed'));
  console.log(`프로토타입: ${dir}`);
  console.log(
    `  extractions/D*.json ${exFiles.length}개 · seed/ ${seedFiles.length}개: ${seedFiles.join(', ')}`,
  );

  const dbFile = path.join(dir, 'db', 'propedia.db');
  if (!fs.existsSync(dbFile))
    throw new Error(
      `${dbFile}이 없어요(검증 결과 evidence_ok·사업 단계가 이 DB에 있어요). 프로토타입 빌드를 먼저 하세요`,
    );

  const extractions = exFiles.map(
    (f) => JSON.parse(fs.readFileSync(path.join(exDir, f), 'utf8')) as Extraction,
  );
  const bjd = parseBjdCsv(fs.readFileSync(path.join(dir, 'seed', 'bjd_codes.csv'), 'utf8'));
  const stageFile = path.join(dir, 'seed', 'stage_templates.yaml');
  const stageLabels = fs.existsSync(stageFile)
    ? parseStageTemplates(fs.readFileSync(stageFile, 'utf8'))
    : null;
  const complexes = ComplexesFileSchema.parse(
    JSON.parse(
      fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complexes.json'), 'utf8'),
    ),
  ).complexes.map((c) => ({ complex_id: c.complex_id, pnu: c.pnu }));

  const res = transformGosi({
    extractions,
    db: await readDb(dbFile),
    bjd,
    stageLabels: stageLabels && stageLabels.length ? stageLabels : null,
    stageLabelsFrom: 'seed/stage_templates.yaml',
    complexes,
    builtOn: todaySeoul(),
    review: fs.existsSync(GOSI_REVIEW_FILE)
      ? {
          file: path.relative(ROOT, GOSI_REVIEW_FILE).split(path.sep).join('/'),
          raw: YAML.parse(fs.readFileSync(GOSI_REVIEW_FILE, 'utf8')) as unknown,
        }
      : null,
    generatedAt: new Date().toISOString(),
    repo: path.basename(dir),
    commit: gitCommit(dir),
  });
  // P36 D-3 고시 등록함(data-src/manual/gosi-inbox.yaml) 문서를 덧붙인다(future:build와 같은 함수, 프로토타입 문서는 그대로)
  const inbox = fs.existsSync(INBOX_FILE) ? InboxSchema.parse(YAML.parse(fs.readFileSync(INBOX_FILE, 'utf8'))) : [];
  const content = JSON.stringify(mergeInboxIntoGosi(res.file, inbox).file) + '\n';
  commitOutputs([{ file: GOSI_OUT, content }], (tmp) => {
    const v: unknown = JSON.parse(fs.readFileSync(tmp.get(GOSI_OUT)!, 'utf8'));
    const p = GosiFileSchema.safeParse(v);
    const errs = p.success
      ? []
      : p.error.issues.slice(0, 10).map((i) => `${i.path.join('.')}: ${i.message}`);
    const coord = findCoordKeys(v);
    if (coord.length) errs.push(`좌표 키가 있어요: ${coord.slice(0, 5).join(', ')}`);
    const gz = gzipSync(content, { level: 9 }).length;
    if (gz > GOSI_GZIP_MAX) errs.push(`gzip ${(gz / 1024).toFixed(1)}KB > 150KB`);
    return errs;
  });

  const f = res.file;
  const count = <T>(xs: readonly T[], k: (x: T) => string) =>
    xs.reduce<Record<string, number>>((a, x) => ((a[k(x)] = (a[k(x)] ?? 0) + 1), a), {});
  console.log(
    `문서 ${f.documents.length}개, 항목 ${f.items.length}개, 사업 ${f.projects.length}개`,
  );
  console.log(`  항목 tier: ${JSON.stringify(count(f.items, (i) => i.tier))}`);
  console.log(
    `  applies tier_class: ${JSON.stringify(
      count(
        f.items.filter((i) => i.tier === 'applies'),
        (i) => i.tier_class ?? '-',
      ),
    )}`,
  );
  console.log(
    `  scope_basis: ${JSON.stringify(count(f.items, (i) => i.scope_basis))}, city_wide ${f.city_wide.length}개`,
  );
  console.log(
    `  사업 단계: ${JSON.stringify(count(f.projects, (p) => `${p.sub_stage_code} ${p.stage_label ?? ''}`.trim()))}`,
  );
  console.log(
    `  기한: ${JSON.stringify(
      count(
        f.projects.flatMap((p) => p.deadlines),
        (d) => deadlineState(d, f.built_on),
      ),
    )} (오늘 ${f.built_on} 기준 참고값, 화면은 보는 날짜로 다시 계산)`,
  );
  console.log(`  제외: ${JSON.stringify(f.excluded)}`);
  console.log(
    `  검수: 양식 ${f.review.file ?? '없음'} · accept ${f.review.accepted} · reject ${f.review.rejected} · skip ${f.review.skipped} · 대기 ${f.pending_review.length}건`,
  );
  console.log(`  단계 이름표: ${f.source.stage_labels_from ?? '없음(코드만)'}`);
  const names = new Map(
    ComplexesFileSchema.parse(
      JSON.parse(
        fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complexes.json'), 'utf8'),
      ),
    ).complexes.map((c) => [c.complex_id, c.name]),
  );
  console.log(
    `  단지 연결 ${f.complex_links.length}개: ${JSON.stringify(count(f.complex_links, (l) => l.link_basis))}`,
  );
  for (const l of f.complex_links)
    console.log(
      `    ${names.get(l.complex_id) ?? l.complex_id} ↔ ${l.project_key} (${l.link_basis}, ${l.pnu})`,
    );
  console.log(
    `  summary null 처리 ${res.summaryNulled.length}건${res.summaryNulled.length ? ': ' + JSON.stringify(res.summaryNulled) : ''}`,
  );
  for (const w of res.warnings) console.warn(`  경고: ${w}`);
  const b = fs.readFileSync(GOSI_OUT);
  console.log(
    `  gosi.json ${(b.length / 1024).toFixed(1)}KB, gzip ${(gzipSync(b, { level: 9 }).length / 1024).toFixed(1)}KB`,
  );
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
