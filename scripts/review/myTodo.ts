/**
 * P61-1 §4 D235 `npm run list:my-todo` → docs/review/YOUNGHYUN_TODO.md(커밋함, verify 밖, 네트워크 없음, 실행 시각 없음 — 같은 입력이면 같은 글).
 * 보고서마다 되풀이하던 "영현이 처리할 것"을 한 파일로 모은다. 자동으로 모으는 곳:
 *  - 관문: data-src/release-gates.yaml에서 **미리보기를 막는 관문**(check:release -- --preview와 같은 판정 gatePasses·previewConditions)
 *  - 출처 요청: 계획 모형 기록이 없는 사업(MEDIA_TODO.md "계획 모형 없음"과 같은 판정) · 구역 도형이 없는 사업 · H-59(HUMAN_TODO.md에서 열림)
 *  - 모형 기록: 동 번호(label)가 없는 동 · 원문 주소가 비어 있는 고시 출처
 *  - 공시지가: 대표 필지 자료가 일찍 끝나는 단지 · 대표 필지 없음·값 없음 단지 · H-60 뒤 원본 zip 삭제
 *  - 금지어 예외 중 사유·승인이 빠진 항목(영현 승인 대기)
 * 순서: 미리보기 공개를 막는 것 → 다음 단계(P61-2) 작업을 막는 것 → 나머지. 순수 함수 myTodoRows·myTodoMarkdown, CLI가 파일을 읽고 쓴다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { gatePasses, previewConditions, readGates } from '../check-release';
import { WORDING_EXCEPTIONS, wordingExceptionOk } from '../../src/lib/wording';

export type TodoGroup = 'preview' | 'next' | 'rest';
export const GROUP_TEXT: Record<TodoGroup, string> = {
  preview: '미리보기 공개를 막는 것',
  next: '다음 단계 작업을 막는 것',
  rest: '나머지',
};

export interface TodoRow {
  key: string;
  group: TodoGroup;
  task: string;
  why: string;
  where: string;
  after: string;
  time: string;
}

/** P61-2(도곡개포한신·한양7차)가 기다리는 사업 — 이 사업의 배치도·구역 도형은 '다음 단계 작업을 막는 것' */
export const NEXT_STEP_PROJECTS: readonly string[] = ['dogok-gaepo-hanshin', 'apgujeong-6-1-hanyang7'];

/** 관문별 할 일 글(관문 표에서 자동으로 고른 뒤 이 글을 붙인다. 없는 관문은 관문 제목·GATES.md) */
export const GATE_TEXT: Readonly<Record<string, Pick<TodoRow, 'task' | 'where' | 'after'>>> = {
  'H-07': {
    task: '브이월드 인증키의 서비스 URL에 운영 주소 등록 + Vercel 환경 변수 확인',
    where: '브이월드(vworld.kr) 오픈API 인증키 관리 · Vercel 프로젝트 설정 · docs/review/GATES.md H-07',
    after: '`npm run vworld:diag -- https://propedia-prototype-mcp.vercel.app` 결과를 Claude에게 → release-gates.yaml H-07 confirmed',
  },
  'H-12': {
    task: '저장소·배포 연결 결정(vercel.json 반영 포함) 확인',
    where: 'GitHub·Vercel 프로젝트 설정 · docs/review/GATES.md H-12',
    after: 'release-gates.yaml H-12 confirmed(Claude에게 "H-12 확인"이라고 알려도 됨)',
  },
  'H-52': {
    task: '쉬운 설명 원고 검토(용어 사전·고시 "쉽게 말하면")',
    where: '`npm run review:glossary` → docs/review/GLOSSARY_REVIEW.md · data-src/manual/gosi-plain.yaml',
    after: '고친 곳을 Claude에게 → 검토 상태를 검토 끝으로, H-52 confirmed',
  },
  'H-53': {
    task: '규제 정보 원문 대조(3건) + 12월 정부 결정 반영',
    where: 'data-src/regulations.yaml · docs/review/GATES.md H-53',
    after: 'verified·verifiedOn·verifiedBy를 채우고 `npm run build:regulations`(Claude가 대신 고쳐도 됨)',
  },
  'H-57': {
    task: '목적별 규칙 순서·"내 조건에서는" 문장·근거 링크 확인',
    where: 'data/rules/persona-rules.yaml · data/rules/type-lenses.yaml(`npm run check:persona-rules`가 확인 전 문장 목록을 출력)',
    after: '확인한 규칙을 verified: true로 → `npm run check:release -- --preview`',
  },
  'H-60': {
    task: '공시지가 자료(OA-1180) 이용 조건·받은 기록 확인',
    where: 'data-src/land-price/SOURCE.json · docs/review/GATES.md H-60',
    after: 'SOURCE.json verified: true + checked_on → 원본 zip 삭제(아래 줄)',
  },
  'H-61': {
    task: '계획 모형(은마) 출처 권리·겹쳐 보기·층수 출처·고시 대조·배치도 버전 확인',
    where: '`npm run massing:overlay -- daechi-eunma` → docs/review/massing-overlay/daechi-eunma.html · docs/review/GATES.md H-61',
    after: 'daechi-eunma.yaml confirmed: true·checked_on·checked_by: 영현 → `npm run build:massing` (Claude에게 "H-61 확인"이라고 알려도 됨)',
  },
};

export interface TodoInput {
  /** 미리보기를 막는 관문(id 순) */
  previewGates: readonly { id: string; title: string; waivable: boolean }[];
  /** 관문별 걸리는 시간(GATES.md) */
  gateTimes: ReadonlyMap<string, string>;
  /** HUMAN_TODO.md에서 아직 열린 번호 */
  humanOpen: ReadonlySet<string>;
  /** 미래 사업(강남구) — 지도에 그려지는가(구역 도형 있음)·모형 기록이 있는가 */
  projects: readonly { id: string; name: string; onMap: boolean; massing: boolean }[];
  /** 모형 기록 — 동 번호(label) 없는 동 수·원문 주소 없는 고시 출처 */
  massing: readonly { project: string; unlabeledTowers: number; noticeNoUrl: readonly { ref: string }[] }[];
  /** 공시지가: 대표 필지 자료가 일찍 끝나는 단지 수, 대표 필지 없음·값 없음 단지 이름, 원본 zip 폴더가 있는가 */
  landPrice: { endedEarly: number; noData: readonly string[]; rawZips: number } | null;
  /** 금지어 예외 중 사유·승인이 빠진 글 */
  pendingExceptions: readonly string[];
}

export function myTodoRows(inp: TodoInput): TodoRow[] {
  const rows: TodoRow[] = [];
  const t = (id: string, d = '—') => inp.gateTimes.get(id) ?? d;
  const gates = [...inp.previewGates].sort((a, b) => Number(a.waivable) - Number(b.waivable) || a.id.localeCompare(b.id));
  for (const g of gates) {
    const x = GATE_TEXT[g.id];
    rows.push({
      key: g.id,
      group: 'preview',
      task: `${g.id} ${x?.task ?? g.title}`,
      why: `미리보기 막음(${g.id}${g.waivable ? '' : ', 보류 불가'})`,
      where: x?.where ?? `docs/review/GATES.md ${g.id}`,
      after: x?.after ?? `release-gates.yaml ${g.id} confirmed`,
      time: t(g.id),
    });
  }
  const byId = [...inp.projects].sort((a, b) => a.id.localeCompare(b.id));
  for (const p of byId) {
    if (p.massing) continue;
    const next = NEXT_STEP_PROJECTS.includes(p.id);
    const zone = !p.onMap;
    rows.push({
      key: `site-plan:${p.id}`,
      group: next ? 'next' : 'rest',
      task: `${p.name} ${zone ? '구역 도형과 ' : ''}배치도(조합 공개 배치도·조감도)`,
      why: next ? `P61-2 계획 모형 시작 조건(_sources/${p.id}/site-plan.png${zone ? ' + 구역 도형' : ''})` : '계획 모형(동별 3D) 없음 — 지금은 육면체',
      where: `data-src/manual/massing/_sources/${p.id}/(git 제외)${zone ? ` · data-src/future/geometry/${p.id}.geojson` : ''} · 정비사업 정보몽땅(cleanup.seoul.go.kr) · docs/review/MEDIA_TODO.md`,
      after: 'Claude에게 "넣었어" → MASSING_RUNBOOK 순서로 모형',
      time: zone ? '약 30분' : '약 10분',
    });
  }
  if (inp.humanOpen.has('H-59'))
    rows.push({
      key: 'H-59',
      group: 'rest',
      task: 'H-59 조감도·평면도 출처 주소 모으기(+ Claude가 넣은 확인 전 조감도 확인)',
      why: '막지 않음(모은 만큼 화면에 보임)',
      where: 'docs/review/MEDIA_TODO.md(`npm run list:media-gaps`) · data-src/manual/renderings.yaml',
      after: '주소 목록을 Claude에게 → add:rendering·add:floorplan',
      time: '건당 약 1~10분',
    });
  for (const m of [...inp.massing].sort((a, b) => a.project.localeCompare(b.project))) {
    if (m.unlabeledTowers > 0)
      rows.push({
        key: `label:${m.project}`,
        group: 'rest',
        task: `${m.project} 고해상도 배치도(동 번호 ${m.unlabeledTowers}동 읽기용, 선택)`,
        why: '막지 않음 — 지금은 "동 번호 확인 전"으로 보임',
        where: `data-src/manual/massing/_sources/${m.project}/(git 제외)`,
        after: 'Claude에게 → 동마다 label',
        time: '약 10분',
      });
    for (const n of m.noticeNoUrl)
      rows.push({
        key: `notice-url:${m.project}:${n.ref}`,
        group: 'rest',
        task: `${n.ref} 원문 주소`,
        why: '막지 않음 — 카드·MCP 출처가 링크 없이 제목만',
        where: `data-src/manual/massing/${m.project}.yaml sources(notice_table) · data-src/manual/gosi-inbox.yaml url`,
        after: '주소를 Claude에게 → url 채우고 build:massing',
        time: '약 5분',
      });
  }
  const lp = inp.landPrice;
  if (lp && lp.endedEarly > 0)
    rows.push({
      key: 'land-price-ended',
      group: 'rest',
      task: `대표 지번 자료가 일찍 끝나는 ${lp.endedEarly}곳 — 대표 지번을 고칠지 정하기`,
      why: '막지 않음 — 카드에 "n년까지예요" 한 줄(D217)',
      where: 'docs/review/LAND_PRICE_TODO.md(`npm run list:land-price-gaps`) · data-src/complex-pnu-overrides.yaml',
      after: '정한 것을 Claude에게',
      time: '약 20분',
    });
  if (lp && lp.noData.length > 0)
    rows.push({
      key: 'land-price-nodata',
      group: 'rest',
      task: `두 단지 위치 자료: 위치·대표 필지가 없는 ${lp.noData.length}곳(${lp.noData.join(' · ')}) — 대표 지번(PNU) 또는 새 GIS건물통합정보 파일`,
      why: '막지 않음 — 지금은 검색에서 카드만 열리고 지도 점·걷는 시간·주변 사업은 "위치 확인 전"(D238)',
      where: 'data-src/complex-pnu-overrides.yaml(디아크리온강남 자곡동 지번) · 새 GIS건물통합정보 AL 파일(강남블루지움) · docs/review/LAND_PRICE_TODO.md',
      after: '정한 PNU·파일을 Claude에게 → build:gangnam·build:points',
      time: '약 10분',
    });
  if (inp.humanOpen.has('H-58'))
    rows.push({
      key: 'H-58',
      group: 'rest',
      task: 'H-58 경매 정보 쓰는 방법(지금 기본값: 법원경매정보 링크만) — 제휴·이용 조건 검토는 선택',
      why: '막지 않음(기록만, 계획서 v5.2의 "H-56")',
      where: 'docs/review/GATES.md H-58 · 법원경매정보(courtauction.go.kr) 이용 조건',
      after: '정하지 않으면 링크만 그대로',
      time: '약 15분',
    });
  if (lp && lp.rawZips > 0)
    rows.push({
      key: 'land-price-zip',
      group: 'rest',
      task: `공시지가 원본 zip ${lp.rawZips}개 삭제(H-60 확인 뒤)`,
      why: '막지 않음 — 저장소 밖 원본(git 제외) 정리',
      where: 'data-src/raw/land-price/',
      after: '없음(다시 받으려면 `npm run fetch:land-price`)',
      time: '약 1분',
    });
  for (const e of inp.pendingExceptions)
    rows.push({
      key: `wording:${e}`,
      group: 'rest',
      task: `금지어 예외 승인: "${e}"`,
      why: '사유·승인이 빠진 예외는 쓰이지 않아 검사 실패(D223)',
      where: 'src/lib/wording.ts WORDING_EXCEPTIONS',
      after: '승인하면 Claude가 approved_by·approved_on을 채움',
      time: '약 2분',
    });
  const order: TodoGroup[] = ['preview', 'next', 'rest'];
  return rows.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}

const cell = (s: string) => s.replaceAll('|', '\\|');

export function myTodoMarkdown(rows: readonly TodoRow[]): string {
  const out = [
    '# 영현 할 일(YOUNGHYUN_TODO)',
    '',
    '`npm run list:my-todo`가 만든다(손으로 고치지 않음, 네트워크 없음). 관문(release-gates.yaml·GATES.md)·출처 요청(MEDIA_TODO.md)·모형 기록·공시지가·금지어 예외에서 자동으로 모은다(D235).',
    '보고서의 "영현이 처리할 것"은 이 파일 경로와 바뀐 줄만 적는다. 순서: 미리보기 공개를 막는 것 → 다음 단계 작업을 막는 것 → 나머지.',
    '',
  ];
  let n = 0;
  for (const g of ['preview', 'next', 'rest'] as TodoGroup[]) {
    const rs = rows.filter((r) => r.group === g);
    out.push(`## ${GROUP_TEXT[g]} ${rs.length}건`, '');
    if (!rs.length) {
      out.push('없음', '');
      continue;
    }
    out.push('| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |', '|---|---|---|---|---|---|');
    for (const r of rs) out.push(`| ${++n} | ${cell(r.task)} | ${cell(r.why)} | ${cell(r.where)} | ${cell(r.after)} | ${cell(r.time)} |`);
    out.push('');
  }
  return out.join('\n');
}

/** GATES.md 요약 표의 마지막 칸(시간) + 관문 절의 "걸리는 시간:" 줄 */
export function parseGateTimes(text: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const line of text.split('\n')) {
    const r = /^\| (H-\d+) [^|]*\|.*\| ([^|]+) \|\s*$/.exec(line);
    if (r) m.set(r[1]!, r[2]!.trim());
  }
  let cur: string | null = null;
  for (const line of text.split('\n')) {
    const h = /^## (H-\d+)/.exec(line);
    if (h) cur = h[1]!;
    const t = /^- 걸리는 시간: (.+)$/.exec(line);
    if (cur && t && !m.has(cur)) m.set(cur, t[1]!.trim());
  }
  return m;
}

export function parseHumanOpen(text: string): Set<string> {
  return new Set([...text.matchAll(/^- \[ \] \*\*(H-\d+)/gm)].map((x) => x[1]!));
}

export function readTodoInput(root = process.cwd()): TodoInput {
  const gates = readGates(path.join(root, 'data-src', 'release-gates.yaml'));
  const conds = previewConditions(root);
  const previewGates = gates.filter((g) => !gatePasses(g, 'preview', conds.met)).map((g) => ({ id: g.id, title: g.title, waivable: g.preview_waivable }));
  const read = (...p: string[]) => fs.readFileSync(path.join(root, ...p), 'utf8');
  const fdir = path.join(root, 'data-src', 'future');
  const built = JSON.parse(read('public', 'data', 'gangnam', 'future-projects.json')) as { projects: { id: string }[] };
  const drawn = new Set(built.projects.map((x) => x.id));
  const mdir = path.join(root, 'data-src', 'manual', 'massing');
  const records = fs.existsSync(mdir) ? fs.readdirSync(mdir).filter((f) => f.endsWith('.yaml')) : [];
  const recs = records.map(
    (f) =>
      YAML.parse(fs.readFileSync(path.join(mdir, f), 'utf8')) as {
        project: string;
        sources: { kind: string; url: string | null; ref?: string | null; title: string }[];
        buildings: { part: string; label?: string }[];
      },
  );
  const modeled = new Set(recs.map((r) => r.project));
  const projects = fs
    .readdirSync(fdir)
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => YAML.parse(fs.readFileSync(path.join(fdir, f), 'utf8')) as { id: string; name: string })
    .filter((p) => p && p.id)
    .map((p) => ({ id: p.id, name: p.name, onMap: drawn.has(p.id), massing: modeled.has(p.id) }));
  const massing = recs.map((r) => ({
    project: r.project,
    unlabeledTowers: r.buildings.filter((b) => b.part === 'tower' && !b.label).length,
    noticeNoUrl: r.sources.filter((s) => s.kind === 'notice_table' && !s.url).map((s) => ({ ref: (s.ref ?? s.title).split(/\s/).slice(0, 2).join(' ') })),
  }));
  let landPrice: TodoInput['landPrice'] = null;
  const lpf = path.join(root, 'public', 'data', 'gangnam', 'complex-land-price.json');
  if (fs.existsSync(lpf)) {
    const f = JSON.parse(fs.readFileSync(lpf, 'utf8')) as {
      source: { year_to: number };
      complexes: Record<string, { rep_pnu: string | null }>;
      parcels: Record<string, { year: number }[]>;
    };
    const names = new Map<string, string>();
    const apt = JSON.parse(read('public', 'data', 'gangnam', 'complexes.json')) as { complexes: { complex_id: string; name: string }[] };
    const oft = JSON.parse(read('public', 'data', 'gangnam', 'officetels-complexes.json')) as { complexes: { officetel_id: string; name: string }[] };
    for (const c of apt.complexes) names.set(c.complex_id, c.name);
    for (const c of oft.complexes) names.set(c.officetel_id, c.name);
    const last = (p: string) => f.parcels[p]?.at(-1)?.year ?? null;
    const entries = Object.entries(f.complexes);
    const endedEarly = entries.filter(([, v]) => v.rep_pnu && last(v.rep_pnu) !== null && last(v.rep_pnu)! < f.source.year_to).length;
    const noData = entries
      .filter(([, v]) => !v.rep_pnu || last(v.rep_pnu) === null)
      .map(([id]) => names.get(id) ?? id)
      .sort((a, b) => a.localeCompare(b, 'ko'));
    const raw = path.join(root, 'data-src', 'raw', 'land-price');
    const rawZips = fs.existsSync(raw) ? fs.readdirSync(raw).filter((x) => x.endsWith('.zip')).length : 0;
    landPrice = { endedEarly, noData, rawZips };
  }
  return {
    previewGates,
    gateTimes: parseGateTimes(read('docs', 'review', 'GATES.md')),
    humanOpen: parseHumanOpen(read('HUMAN_TODO.md')),
    projects,
    massing,
    landPrice,
    pendingExceptions: WORDING_EXCEPTIONS.filter((e) => !wordingExceptionOk(e)).map((e) => e.text),
  };
}

function main(): void {
  const root = process.cwd();
  const rows = myTodoRows(readTodoInput(root));
  const out = path.join(root, 'docs', 'review', 'YOUNGHYUN_TODO.md');
  fs.writeFileSync(out, myTodoMarkdown(rows));
  const c = (g: TodoGroup) => rows.filter((r) => r.group === g).length;
  console.log(`list:my-todo: 미리보기 막음 ${c('preview')} · 다음 단계 ${c('next')} · 나머지 ${c('rest')} → ${path.relative(root, out)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
