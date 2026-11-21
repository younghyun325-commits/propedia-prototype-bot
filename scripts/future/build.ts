/**
 * P36 D npm run future:build — 검사 → 결과 파일 2개 → 고시 피드 → 철거 후보(네트워크 없음).
 *  - 검사(validate.ts) 실패가 하나라도 있으면 아무 파일도 쓰지 않고 실패한다(출처 없는 숫자·검토 상태 없음·권리에 맞지 않는 이미지 등).
 *  - public/data/gangnam/future-projects.json·future-buildings.geojson(git·배포 포함: 고시 숫자와 사람이 그린 도형만, 건물 파일(H-54) 내용 없음)
 *  - public/data/gangnam/gosi.json documents에 등록함 고시 덧붙임 + public/data/gangnam/gosi-feed-inbox.json(지도 피드가 합쳐 보임)
 *  - data-src/future/<id>.demolish-candidates.json(동별 건물 파일이 있을 때만 — 없으면 경고만)
 * 내용이 같으면 파일을 쓰지 않는다(git 변경이 생기지 않게). 배포 빌드(npm run build)는 이 결과 파일만 읽는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { GosiFileSchema } from '../../src/data/gosi';
import { RulesFileSchema } from '../../src/data/types';
import { getRule } from '../../src/engine/rules';
import { readGates } from '../check-release';
import { DEMOLISH_RULE, demolishCandidates, futureBuildingsGeojson, futureProjectsFile, numberNotesByGosi, type ExistingBuilding } from './build-core';
import { polygonsOf } from './geo';
import { inboxFeedFile, mergeInboxIntoGosi } from './gosiFeed';
import { futurePaths, readValidateInput, todaySeoul } from './io';
import { InboxSchema } from './schema';
import { validateFuture } from './validate';

export const FUTURE_OUT = (root: string) => ({
  projects: path.join(root, 'public', 'data', 'gangnam', 'future-projects.json'),
  buildings: path.join(root, 'public', 'data', 'gangnam', 'future-buildings.geojson'),
  gosi: path.join(root, 'public', 'data', 'gangnam', 'gosi.json'),
  inboxFeed: path.join(root, 'public', 'data', 'gangnam', 'gosi-feed-inbox.json'),
  mapFeed: path.join(root, 'public', 'data', 'map', 'feed.json'),
});

/** 내용이 다를 때만 쓴다 → 썼으면 true */
export function writeIfChanged(file: string, text: string): boolean {
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return true;
}

/** 동별 건물 파일 → 철거 후보 계산용(파일이 없으면 null) */
export function readExistingBuildings(dir: string): ExistingBuilding[] | null {
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((f) => /^\d{10}\.geojson$/.test(f));
  if (!files.length) return null;
  const out: ExistingBuilding[] = [];
  for (const f of files) {
    const fc = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { features: { properties: Record<string, unknown>; geometry: unknown }[] };
    for (const x of fc.features) {
      const polys = polygonsOf(x.geometry);
      if (!polys) continue;
      const p = x.properties;
      out.push({
        id: String(p.id),
        bjd: f.slice(0, 10),
        h: typeof p.h === 'number' ? p.h : null,
        floors: typeof p.floors === 'number' ? p.floors : null,
        approved_year: typeof p.approved_year === 'number' ? p.approved_year : null,
        complex_id: typeof p.complex_id === 'string' ? p.complex_id : null,
        stale: p.stale === true,
        polys,
      });
    }
  }
  return out;
}

export interface FutureBuildReport {
  ok: boolean;
  lines: string[];
}

export function runFutureBuild(root: string, today = todaySeoul()): FutureBuildReport {
  const p = futurePaths(root);
  const out = FUTURE_OUT(root);
  const lines: string[] = [];
  const v = validateFuture(readValidateInput(p, today));
  if (v.errors.length) return { ok: false, lines: [`future:build 실패 ${v.errors.length}건(파일을 쓰지 않았어요):`, ...v.errors.map((e) => `- ${e}`)] };

  const rules = RulesFileSchema.parse(JSON.parse(fs.readFileSync(p.rules, 'utf8'))).rules;
  const rule = getRule(rules as never, 'future.floor_height_m', today);
  const floorHeightM = rule?.value ? (rule.value as { m: number }).m : null;
  const h06 = readGates(path.join(root, 'data-src', 'release-gates.yaml')).find((g) => g.id === 'H-06');
  const opts = { floorHeightM, floorHeightVerified: !!rule?.verified, h06Confirmed: h06?.status === 'confirmed' };
  const heightErrors: string[] = [];
  const projectsFile = futureProjectsFile(v, opts);
  const buildings = futureBuildingsGeojson(v, opts, heightErrors);
  if (heightErrors.length) return { ok: false, lines: ['future:build 실패(파일을 쓰지 않았어요):', ...heightErrors.map((e) => `- ${e}`)] };

  const pj = `${JSON.stringify(projectsFile, null, 1)}\n`;
  const bj = `${JSON.stringify(buildings)}\n`;
  const w1 = writeIfChanged(out.projects, pj);
  const w2 = writeIfChanged(out.buildings, bj);
  const gz = (s: string) => (zlib.gzipSync(s, { level: 9 }).length / 1024).toFixed(1);
  lines.push(
    `미래 사업 ${projectsFile.counts.projects}곳(자료 대기 ${projectsFile.counts.pending} · 검토 전 ${projectsFile.counts.review_pending} · 권리 보류 ${projectsFile.counts.rights_hold}), 도형 ${buildings.features.length}개`,
    `  future-projects.json ${w1 ? '씀' : '같음'} · gzip ${gz(pj)}KB / future-buildings.geojson ${w2 ? '씀' : '같음'} · gzip ${gz(bj)}KB`,
    `  층고 규칙 future.floor_height_m = ${floorHeightM ?? '없음'}m(${opts.floorHeightVerified ? '확인' : '확인 전'})`,
  );
  for (const x of projectsFile.projects) {
    const bases = [...new Set(buildings.features.filter((f) => f.properties.project_id === x.id).map((f) => f.properties.height_basis))];
    lines.push(`  ${x.id}: ${x.precision} · ${x.review.status} · 높이 근거 ${bases.join('·') || '-'}${x.rights_hold ? ' · 권리 보류(H-06)' : ''}`);
  }
  for (const q of v.pending) lines.push(`  자료 대기 ${q.id}: ${q.missing.join(', ')}`);

  // 고시 피드
  const inbox = fs.existsSync(p.inbox) ? InboxSchema.parse(YAML.parse(fs.readFileSync(p.inbox, 'utf8'))) : [];
  const gosi = GosiFileSchema.parse(JSON.parse(fs.readFileSync(out.gosi, 'utf8')));
  const merged = mergeInboxIntoGosi(gosi, inbox);
  const w3 = merged.file !== gosi && writeIfChanged(out.gosi, `${JSON.stringify(merged.file)}\n`);
  const mapFeed = fs.existsSync(out.mapFeed) ? (JSON.parse(fs.readFileSync(out.mapFeed, 'utf8')) as { items: { doc_id: string; gosi_no: string | null }[] }).items : [];
  const existing = [
    ...gosi.documents.filter((d) => d.origin !== 'inbox').map((d) => ({ label: d.doc_id, gosi_no: d.gosi_no })),
    ...mapFeed.map((i) => ({ label: `지도 피드 ${i.doc_id}`, gosi_no: i.gosi_no })),
  ];
  const feed = inboxFeedFile(inbox, existing, numberNotesByGosi(v.parsed));
  const w4 = writeIfChanged(out.inboxFeed, `${JSON.stringify(feed.file, null, 1)}\n`);
  const lb = gosi.complex_links.reduce<Record<string, number>>((m, l) => ((m[l.link_basis] = (m[l.link_basis] ?? 0) + 1), m), {});
  lines.push(
    `고시 피드: 등록함 ${inbox.length}건 → gosi.json에 ${merged.merge.entries.length}건(${w3 ? '씀' : '같음'}) · 지도 피드에 ${feed.file.items.length}건(${w4 ? '씀' : '같음'}), 고시 번호 중복으로 뺀 것 ${feed.merge.duplicates.length}건`,
    `  단지 연결(link_basis): 새로 만든 연결 0(기존 ${JSON.stringify(lb)} 그대로)`,
    ...feed.merge.duplicates.map((d) => `  중복 ${d.id}(${d.gosi_no}) = ${d.with}`),
  );

  // 철거 후보
  const existingB = v.zones.size ? readExistingBuildings(p.buildingsDir) : null;
  if (v.zones.size && !existingB) lines.push('철거 후보: 동별 건물 파일이 없어 계산하지 않았어요(npm run build:buildings 뒤 다시)');
  if (existingB)
    for (const [id, zone] of v.zones) {
      const c = demolishCandidates(zone, existingB);
      const body = { project_id: id, rule: DEMOLISH_RULE, candidates: c };
      writeIfChanged(path.join(p.futureDir, `${id}.demolish-candidates.json`), `${JSON.stringify(body, null, 1)}\n`);
      lines.push(
        `철거 후보 ${id}: ${c.length}개(경계에 걸침 ${c.filter((x) => x.boundary).length} · 철거 제안 ${c.filter((x) => x.suggest).length}) — yaml demolish에는 사람이 옮겨요`,
      );
    }
  if (v.warnings.length) lines.push(`경고 ${v.warnings.length}건:`, ...v.warnings.map((w) => `- ${w}`));
  return { ok: true, lines };
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const r = runFutureBuild(process.cwd());
  (r.ok ? console.log : console.error)(r.lines.join('\n'));
  if (!r.ok) process.exit(1);
}
