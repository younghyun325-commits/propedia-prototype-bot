/**
 * P57 3-1·3-2 등록 도우미(제품 기능): `npm run add:rendering -- <사업 id> <주소> [--title "…"] [--org "…"] [--date YYYY-MM-DD]`,
 * `npm run add:floorplan -- <단지 id> <전용면적> <주소> [--title "…"] [--org "…"] [--date YYYY-MM-DD]`.
 *
 * - yaml 라이브러리 문서(Document)로 읽고 써서 **주석·순서를 유지**한다. 넣는 값 rights: link_only · added_by: younghyun · added_on(오늘) ·
 *   (P63-1 결정 I) 기본 confirmed: false. `--confirmed`일 때만 confirmed: true + confirmed_by: 영현 + checked_on: 오늘.
 *   **Claude는 `--confirmed`를 쓰지 않는다**(영현이 원문을 직접 확인했을 때만).
 * - 확인: id가 있음 · 주소가 https:// · 같은 기록이 있으면 넣지 않고 "이미 있어요" · 평면도 전용면적이 평형 줄과 ±0.5㎡ 안(아니면 그 단지 전용면적 목록을 보이고 넣지 않음).
 * - 포털·중개 사이트 주소는 넣지 않음(권리 없음), 공식 기관이 아닌 주소는 넣되 한 줄 경고.
 * - 네트워크 요청 없음(주소가 열리는지 확인하지 않는다). 끝나면 check:media를 바로 돌린다(CLI).
 * 핵심은 순수 함수(addRenderingText·addFloorplanText — 글 → 글), 테스트가 같은 함수를 쓴다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML, { isSeq, type YAMLSeq } from 'yaml';
import { hostOf, isHttps, isOfficial, isPortal, matchArea, MEDIA_COPY } from '../../src/domain/media';

export const ADD_COPY = {
  exists: '이미 있어요',
  portal: '포털·중개 사이트 평면도·조감도는 권리가 없어 쓸 수 없어요',
  notOfficial: '공식 기관 주소가 아니에요. 원문 권리를 확인하세요.',
  notHttps: '주소는 https://로 시작해야 해요',
  noProject: (id: string) => `사업 id ${id}가 미래 사업 파일(data-src/future/)에 없어요`,
  noComplex: (id: string) => `단지 id ${id}가 단지 자료에 없어요`,
  areaMismatch: (m2: number, list: readonly number[]) => `전용면적 ${m2}㎡가 이 단지 평형 줄과 맞지 않아요. 이 단지 전용면적: ${list.length ? list.join(', ') : '(평형 줄 없음)'}㎡`,
  added: (what: string) => `${what}을 넣었어요`,
} as const;

export interface AddResult {
  ok: boolean;
  /** 바뀐 YAML 글(넣지 않았으면 원래 글) */
  text: string;
  messages: string[];
}

export interface AddOptions {
  title?: string;
  org?: string;
  date?: string | null;
  /**
   * P63-1 결정 I: `--confirmed` — 영현이 원문을 직접 확인했을 때만. 없으면 confirmed: false(확인 칸 없음).
   * Claude는 이 옵션을 쓰지 않는다.
   */
  confirmed?: boolean;
}

/** P63-1 결정 I: 확인 칸(기본 false, --confirmed면 영현 확인 기록) */
export function confirmFields(o: AddOptions, today: string): Record<string, unknown> {
  return o.confirmed ? { confirmed: true, confirmed_by: '영현', checked_on: today } : { confirmed: false };
}
export const CONFIRMED_HELP = '--confirmed: 영현이 원문을 직접 확인했을 때만 쓰세요. Claude는 쓰지 않습니다.';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 공통 주소 검사: 포털 → 거절, https 아님 → 거절, 공식 아님 → 경고(넣음) */
function urlChecks(url: string): { stop: string | null; warn: string | null } {
  if (isPortal(url)) return { stop: ADD_COPY.portal, warn: null };
  if (!isHttps(url)) return { stop: ADD_COPY.notHttps, warn: null };
  return { stop: null, warn: isOfficial(url) ? null : ADD_COPY.notOfficial };
}

/** 흐름 목록(`[]`)을 블록 목록으로 바꿔 한 줄씩 보이게 */
function blockSeq(seq: unknown): YAMLSeq | null {
  if (!isSeq(seq)) return null;
  seq.flow = false;
  return seq;
}

/** renderings.yaml 글에 조감도 출처 한 줄(link_only)을 넣는다 */
export function addRenderingText(text: string, projectId: string, url: string, ctx: { projectIds: readonly string[]; projectName?: (id: string) => string | null; today: string }, o: AddOptions = {}): AddResult {
  const u = urlChecks(url);
  if (u.stop) return { ok: false, text, messages: [u.stop] };
  if (!ctx.projectIds.includes(projectId)) return { ok: false, text, messages: [ADD_COPY.noProject(projectId)] };
  if (o.date && !DATE_RE.test(o.date)) return { ok: false, text, messages: ['날짜는 YYYY-MM-DD예요'] };
  const doc = YAML.parseDocument(text);
  // 빈 파일(주석만)이면 빈 목록부터. 맨 위가 목록이 아니면(map 등) 아래에서 멈춘다
  if (doc.contents === null) doc.contents = doc.createNode([]) as never;
  const seq = blockSeq(doc.contents);
  if (!seq) return { ok: false, text, messages: ['renderings.yaml 맨 위가 목록이 아니에요'] };
  const rows = (seq.toJSON() as { id?: string; project?: string; url?: string }[]) ?? [];
  if (rows.some((r) => r.project === projectId && r.url === url)) return { ok: false, text, messages: [ADD_COPY.exists] };
  const ids = new Set(rows.map((r) => r.id));
  let n = rows.filter((r) => r.project === projectId).length + 1;
  while (ids.has(`r-${projectId}-${n}`)) n++;
  const name = ctx.projectName?.(projectId) ?? projectId;
  seq.add(
    doc.createNode({
      id: `r-${projectId}-${n}`,
      project: projectId,
      title: o.title ?? `${name} 조감도 출처`,
      publisher: o.org ?? hostOf(url) ?? '기관 미상',
      url,
      date: o.date ?? null,
      rights: 'link_only',
      permission: null,
      image: null,
      caption_note: MEDIA_COPY.draftNote,
      added_by: 'younghyun',
      ...confirmFields(o, ctx.today),
      added_on: ctx.today,
    }),
  );
  return { ok: true, text: doc.toString({ lineWidth: 0 }), messages: [...(u.warn ? [u.warn] : []), ADD_COPY.added('조감도 출처')] };
}

/** floorplans.yaml 글에 평면도 출처 한 줄(link_only)을 넣는다 */
export function addFloorplanText(text: string, complexId: string, m2: number, url: string, ctx: { areasOf: (id: string) => readonly number[] | null; today: string }, o: AddOptions = {}): AddResult {
  const u = urlChecks(url);
  if (u.stop) return { ok: false, text, messages: [u.stop] };
  const areas = ctx.areasOf(complexId);
  if (areas === null) return { ok: false, text, messages: [ADD_COPY.noComplex(complexId)] };
  if (!Number.isFinite(m2) || m2 <= 0) return { ok: false, text, messages: ['전용면적은 ㎡ 숫자예요'] };
  const m = matchArea(m2, areas);
  if (m.match === null) return { ok: false, text, messages: [ADD_COPY.areaMismatch(m2, areas)] };
  if (o.date && !DATE_RE.test(o.date)) return { ok: false, text, messages: ['날짜는 YYYY-MM-DD예요'] };
  const doc = YAML.parseDocument(text);
  const seq = blockSeq(doc.get('floorplans', true));
  if (!seq) return { ok: false, text, messages: ['floorplans.yaml에 floorplans 목록이 없어요'] };
  const rows = (seq.toJSON() as { complex_id: string; exclusive_m2: number; source_url: string }[]) ?? [];
  if (rows.some((r) => r.complex_id === complexId && Math.abs(r.exclusive_m2 - m.match!) < 1e-9 && r.source_url === url)) return { ok: false, text, messages: [ADD_COPY.exists] };
  seq.add(
    doc.createNode({
      complex_id: complexId,
      exclusive_m2: m.match,
      source_org: o.org ?? hostOf(url) ?? '기관 미상',
      source_title: o.title ?? '평면도 출처',
      source_date: o.date ?? null,
      source_url: url,
      rights: 'link_only',
      image: null,
      sha256: null,
      permission: null,
      added_by: 'younghyun',
      ...confirmFields(o, ctx.today),
      added_on: ctx.today,
    }),
  );
  return { ok: true, text: doc.toString({ lineWidth: 0 }), messages: [...(u.warn ? [u.warn] : []), ADD_COPY.added('평면도 출처')] };
}

/** 명령줄 → 위치 인자 + --title·--org·--date */
export function parseAddArgs(argv: readonly string[]): { pos: string[]; opts: AddOptions } {
  const pos: string[] = [];
  const opts: AddOptions = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === '--confirmed') opts.confirmed = true;
    else if (a === '--title' || a === '--org' || a === '--date') {
      const v = argv[++i];
      if (v !== undefined) opts[a.slice(2) as 'title' | 'org' | 'date'] = v;
    } else pos.push(a);
  }
  return { pos, opts };
}

async function main(): Promise<void> {
  const kind = process.argv[2];
  const { pos, opts } = parseAddArgs(process.argv.slice(3));
  const { mediaPaths, areasLookup } = await import('./io');
  const { futurePaths, readValidateInput, todaySeoul } = await import('../future/io');
  const { validateFuture } = await import('../future/validate');
  const { checkMedia } = await import('../check-media');
  const root = process.cwd();
  const p = mediaPaths(root);
  const today = todaySeoul();
  let r: AddResult;
  let file: string;
  if (kind === 'rendering') {
    if (pos.length < 2) return void console.error(`쓰는 법: npm run add:rendering -- <사업 id> <주소> [--title "…"] [--org "…"] [--date YYYY-MM-DD] [--confirmed]\n${CONFIRMED_HELP}`);
    const v = validateFuture(readValidateInput(futurePaths(root), today));
    file = p.renderings;
    r = addRenderingText(fs.readFileSync(file, 'utf8'), pos[0]!, pos[1]!, { projectIds: v.parsed.map((x) => x.id), projectName: (id) => v.parsed.find((x) => x.id === id)?.name ?? null, today }, opts);
  } else if (kind === 'floorplan') {
    if (pos.length < 3) return void console.error(`쓰는 법: npm run add:floorplan -- <단지 id> <전용면적> <주소> [--title "…"] [--org "…"] [--date YYYY-MM-DD] [--confirmed]\n${CONFIRMED_HELP}`);
    file = p.floorplans;
    r = addFloorplanText(fs.readFileSync(file, 'utf8'), pos[0]!, Number(pos[1]), pos[2]!, { areasOf: areasLookup(root), today }, opts);
  } else return void console.error('add:rendering 또는 add:floorplan으로 불러 주세요');
  for (const m of r.messages) console.log(m);
  if (!r.ok) {
    process.exitCode = 1;
    return;
  }
  fs.writeFileSync(file, r.text);
  if (kind === 'floorplan') {
    const { buildFloorplans } = await import('../build-floorplans');
    buildFloorplans(root);
  }
  const c = checkMedia(root, today);
  for (const l of c.lines) console.log(l);
  console.log(c.ok ? 'check:media 통과' : `check:media 문제 ${c.problems.length}건:\n- ${c.problems.join('\n- ')}`);
  if (!c.ok) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) void main();
