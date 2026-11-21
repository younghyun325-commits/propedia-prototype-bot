/**
 * P37 F 가상 예시 모드(화면 검사 전용) 자료 만들기: npm run future:fixture
 *  - 입력: tests/fixtures/future-view/(가상 사업 2곳·등록함·조감도 기록, 이름은 모두 "[가상]"으로 시작)
 *  - 출력: tests/fixtures/future-view/out/future-projects.fixture.json · future-buildings.fixture.geojson
 *    (future:build와 같은 검사·같은 결과 함수. data-src/·public/에 쓰지 않는다)
 *  - 화면 검사용 빌드(npm run build:review, .env.review VITE_FUTURE_FIXTURE=1)만 vite.config.ts가 이 두 파일을 dist-review에 넣는다.
 *    배포 빌드에 들어가면 check:dist --strict가 실패한다(파일 이름·"[가상]" 글자·표식).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { RulesFileSchema } from '../../src/data/types';
import { getRule } from '../../src/engine/rules';
import type { FutureProjectsFile } from '../../src/data/future';
import { futureBuildingsGeojson, futureProjectsFile, type FutureFeature } from './build-core';
import { writeIfChanged } from './build';
import { inboxFeedFile, type InboxFeedFile } from './gosiFeed';
import { futurePaths, readValidateInput, todaySeoul } from './io';
import { validateFuture } from './validate';

export const FIXTURE_DIR = (root: string) => path.join(root, 'tests', 'fixtures', 'future-view');
export const FIXTURE_FILES = {
  projects: 'future-projects.fixture.json',
  buildings: 'future-buildings.fixture.geojson',
  /** 가상 고시(사업 카드 '관련 고시'). 가상 모드에서는 실제 등록함 피드 대신 이것을 읽는다 */
  feed: 'gosi-feed-inbox.fixture.json',
} as const;
/** 가상 사업 이름·라벨·고시 번호의 접두(F: 모두 이것으로 시작해야 한다) */
export const FIXTURE_PREFIX = '[가상]';

export interface FixtureBuild {
  ok: boolean;
  lines: string[];
  projects?: FutureProjectsFile;
  buildings?: { type: 'FeatureCollection'; features: FutureFeature[] };
  feed?: InboxFeedFile;
}

export function buildFixture(root: string, today = todaySeoul()): FixtureBuild {
  const dir = FIXTURE_DIR(root);
  const p = { ...futurePaths(root), futureDir: path.join(dir, 'future'), inbox: path.join(dir, 'gosi-inbox.yaml'), renderings: path.join(dir, 'renderings.yaml') };
  const v = validateFuture(readValidateInput(p, today));
  if (v.errors.length) return { ok: false, lines: ['future:fixture 실패:', ...v.errors.map((e) => `- ${e}`)] };
  const bad = v.parsed.filter((x) => !x.name.startsWith(FIXTURE_PREFIX));
  if (bad.length) return { ok: false, lines: [`이름이 "${FIXTURE_PREFIX}"로 시작하지 않는 가상 사업: ${bad.map((x) => x.id).join(', ')}`] };
  const rules = RulesFileSchema.parse(JSON.parse(fs.readFileSync(p.rules, 'utf8'))).rules;
  const rule = getRule(rules as never, 'future.floor_height_m', today);
  const opts = { floorHeightM: rule?.value ? (rule.value as { m: number }).m : null, floorHeightVerified: !!rule?.verified, h06Confirmed: false };
  const errors: string[] = [];
  const projects = futureProjectsFile(v, opts);
  const buildings = futureBuildingsGeojson(v, opts, errors);
  if (errors.length) return { ok: false, lines: errors };
  return {
    ok: true,
    projects,
    buildings,
    feed: inboxFeedFile(v.inbox, []).file,
    lines: [
      `가상 사업 ${projects.counts.projects}곳(검토 전 ${projects.counts.review_pending}) · 도형 ${buildings.features.length}개 · 철거 ${projects.projects.reduce((s, x) => s + x.demolish.length, 0)}`,
      ...v.warnings.filter((w) => !w.includes('검토 전')).map((w) => `경고 ${w}`),
    ],
  };
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const root = process.cwd();
  const r = buildFixture(root);
  if (!r.ok) {
    console.error(r.lines.join('\n'));
    process.exit(1);
  }
  const out = path.join(FIXTURE_DIR(root), 'out');
  const w1 = writeIfChanged(path.join(out, FIXTURE_FILES.projects), `${JSON.stringify(r.projects, null, 1)}\n`);
  const w2 = writeIfChanged(path.join(out, FIXTURE_FILES.buildings), `${JSON.stringify(r.buildings)}\n`);
  const w3 = writeIfChanged(path.join(out, FIXTURE_FILES.feed), `${JSON.stringify(r.feed, null, 1)}\n`);
  console.log([...r.lines, `  ${FIXTURE_FILES.projects} ${w1 ? '씀' : '같음'} · ${FIXTURE_FILES.buildings} ${w2 ? '씀' : '같음'} · ${FIXTURE_FILES.feed} ${w3 ? '씀' : '같음'}`].join('\n'));
}
