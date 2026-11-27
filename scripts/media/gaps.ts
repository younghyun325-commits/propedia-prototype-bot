/**
 * P57 3-3 `npm run list:media-gaps` → docs/review/MEDIA_TODO.md(커밋함, verify 밖 — 커밋 전에 한 번 돌려 갱신).
 * 영현 님이 조감도·평면도 출처를 모을 때 쓰는 목록:
 *  - 사업: 미래 사업 파일(강남구) 중 조감도 기록이 없는 것 — 사업 id·이름·단계·검색 힌트(정비사업 정보몽땅), 찾아봤지만 공식 페이지가 없던 사업은 "공식 페이지 못 찾음"
 *  - 평면도: 신호등 대상 아파트 — 단지 id·이름·전용면적 목록·준공 연도
 * 청약홈 모집공고 표시(준공 2007년 이후)는 공고 보존 범위를 확인하지 못해 붙이지 않는다(APPLYHOME_MARK — 보고 "알아 둘 것").
 * 순수 함수 gapsMarkdown(입력 → 글), CLI가 파일을 읽고 쓴다. 네트워크 없음, 실행 시각 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** 2007년 이후 준공 단지에 "청약홈 모집공고가 있을 수 있음"을 붙일지 — 보존 범위를 확인하지 못해 끔(3-3) */
export const APPLYHOME_MARK = false;
export const APPLYHOME_FROM_YEAR = 2007;
export const APPLYHOME_TEXT = '청약홈 모집공고가 있을 수 있음';

/** P57 4장에서 허용 도메인 안 공식 조감도 페이지를 찾아봤지만 못 찾은 사업(사업 id) */
export const SEARCHED_NOT_FOUND: readonly string[] = [
  // 정비사업 정보몽땅 조감도 탭(단계 101·102·103)에 이미지 없음, 서울시·강남구 보도자료는 글만(2026-11-27 확인)
  'apgujeong-6-1-hanyang7',
  // 강남구 모아타운 게시판·서울시 소식에 조감도 이미지 없음(관리계획 공람 단계)
  'ilwon-daecheong-north-moatown',
];

/**
 * P60-2 계획 모형 출처 현황(사람이 확인한 사실 — P60 조사 결과). 모형 기록(data-src/manual/massing/<id>.yaml)이 없는 사업에만 보인다.
 * 고시 PDF는 저장소 로컬(data-src/raw/gosi/, git 제외)에 있는 것을 쪽 그림으로 확인했다.
 */
export const MASSING_SOURCE_STATUS: Readonly<Record<string, string>> = {
  'dogok-gaepo-hanshin': '고시(서울시고시 제2026-169호) 붙임에 동 배치도 없음(정비계획 결정도는 구역·획지·용적률만) · 조감도 기록 있음(정보몽땅, 확인 전) · 구역 도형도 없음(자료 대기) — 조합 공개 배치도 필요',
  'apgujeong-6-1-hanyang7': '고시(강남구고시 제2026-2347호) 붙임에 동 배치도 없음(가구·획지·높이 결정도만, 21쪽 빈 쪽) · 조감도 기록 없음 — 조합 공개 배치도·조감도 필요',
  'ilwon-daecheong-north-moatown':
    '고시 15쪽 그림 없음(2026-11-28 확인): 강남구고시 제2026-1034호 15쪽 "건축물 배치 및 기타에 관한 계획(안)"은 1·2구역·필지 1~12·주차장·건축한계선·가로활성화 구간만 있고 동 배치(건물 모양)가 없음 — P60에서 비어 보인 것은 그림(JBIG2)을 풀지 못한 변환 탓(P61-1, pdfjs-dist + wasm으로 다시 그림). 모형은 만들지 않음(LOD0) · 구역 도형도 없음(자료 대기)',
};

export interface GapProject {
  id: string;
  name: string;
  stage: string;
  renderings: number;
  /** P59F D222 지도에 그려지는 사업인가(future-projects.json projects에 있음). 아니면(자료 대기·권리 보류) 조감도 기록이 있어도 화면에 안 보인다(D204) */
  onMap?: boolean;
  /** P60-2 계획 모형 기록이 있는가(public/data/massing/index.json) */
  massing?: boolean;
}
export interface GapComplex {
  id: string;
  name: string;
  build_year: number | null;
  areas: readonly number[];
  floorplans: number;
}

export const GAPS_USAGE = [
  '- 조감도: `npm run add:rendering -- daechi-eunma https://news.seoul.go.kr/… --title "은마아파트 재건축 정비계획 결정" --org "서울특별시" --date 2025-01-01`',
  '- 평면도: `npm run add:floorplan -- kapt:A13583507 84.43 https://www.applyhome.co.kr/… --title "○○ 입주자 모집공고" --org "한국부동산원 청약홈"`',
];

export function gapsMarkdown(projects: readonly GapProject[], complexes: readonly GapComplex[], notFound: readonly string[] = SEARCHED_NOT_FOUND): string {
  const p = projects.filter((x) => x.renderings === 0).sort((a, b) => (a.id < b.id ? -1 : 1));
  // P59F D222: 조감도 기록은 있지만 사업이 지도에 없어(자료 대기) 숨겨진 것 — 따로 표시(D204 그대로 숨김)
  const waiting = projects.filter((x) => x.renderings > 0 && x.onMap === false).sort((a, b) => (a.id < b.id ? -1 : 1));
  // P60-2 계획 모형이 없는 사업(모형 표시를 모르는 입력은 빼지 않음 — massing이 false일 때만)
  const noModel = projects.filter((x) => x.massing === false).sort((a, b) => (a.id < b.id ? -1 : 1));
  const c = complexes.filter((x) => x.floorplans === 0).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : 1));
  const mark = (y: number | null) => (APPLYHOME_MARK && y !== null && y >= APPLYHOME_FROM_YEAR ? ` · ${APPLYHOME_TEXT}` : '');
  return [
    '# 조감도·평면도 출처 모으기(H-59)',
    '',
    '`npm run list:media-gaps`가 만든다(손으로 고치지 않음). 출처는 공식 기관 페이지만 — 포털·중개 사이트(네이버 부동산·호갱노노·직방·다방·KB부동산·부동산114)는 권리가 없어 쓰지 않는다.',
    '',
    '## 쓰는 법',
    '',
    ...GAPS_USAGE,
    '- 주소 목록을 Claude에게 주면 같은 도우미로 넣어 준다. 이미지는 내려받지 않는다(출처 카드만, link_only).',
    '',
    `## 조감도 기록이 없는 사업 ${p.length}곳`,
    '',
    '| 사업 id | 이름 | 단계 | 찾는 곳 |',
    '|---|---|---|---|',
    ...p.map((x) => `| ${x.id} | ${x.name} | ${x.stage} | ${notFound.includes(x.id) ? '공식 페이지 못 찾음(P57) · ' : ''}정비사업 정보몽땅(cleanup.seoul.go.kr)에서 "${x.name}" 검색 |`),
    '',
    `## 조감도 기록 있음 · 지도 표시 대기 ${waiting.length}곳`,
    '',
    '사업이 지도에 그려지지 않아(자료 대기 — 구역 도형·최고 층수 등) 조감도 기록이 화면에 안 보인다(D204·D222). 사업 자료가 채워져 지도에 나오면 그대로 보인다.',
    '',
    '| 사업 id | 이름 | 단계 | 조감도 기록 |',
    '|---|---|---|---|',
    ...waiting.map((x) => `| ${x.id} | ${x.name} | ${x.stage} | ${x.renderings}건 |`),
    '',
    `## 계획 모형(동별 3D) 없음 ${noModel.length}곳`,
    '',
    '모형 기록(data-src/manual/massing/<사업 id>.yaml)이 없는 사업은 지도에서 정비구역을 계획 최고층으로 세운 육면체(LOD0)로 보인다. 만드는 순서는 docs/review/MASSING_RUNBOOK.md.',
    '',
    '| 사업 id | 이름 | 지도 | 출처 현황 |',
    '|---|---|---|---|',
    ...noModel.map((x) => `| ${x.id} | ${x.name} | ${x.onMap ? '그려짐(육면체)' : '자료 대기'} | ${MASSING_SOURCE_STATUS[x.id] ?? '조사 전'} |`),
    '',
    `## 평면도 기록이 없는 아파트 ${c.length}곳`,
    '',
    '전용면적은 단지 카드 \'평형 정보\'와 같은 값(㎡). 평면도를 넣을 때 이 값과 ±0.5㎡ 안이어야 한다.',
    '',
    '| 단지 id | 이름 | 준공 | 전용면적(㎡) |',
    '|---|---|---|---|',
    ...c.map((x) => `| ${x.id} | ${x.name} | ${x.build_year ?? '-'}${mark(x.build_year)} | ${x.areas.length ? x.areas.join(', ') : '-'} |`),
    '',
  ].join('\n');
}

async function main(): Promise<void> {
  const root = process.cwd();
  const { mediaPaths, readComplexes, readYaml } = await import('./io');
  const { futurePaths, readValidateInput, todaySeoul } = await import('../future/io');
  const { validateFuture } = await import('../future/validate');
  const p = mediaPaths(root);
  const v = validateFuture(readValidateInput(futurePaths(root), todaySeoul()));
  // P59F D222 지도에 그려지는 사업 = 빌드 결과 future-projects.json projects(자료 대기·권리 보류는 빠짐)
  const built = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'gangnam', 'future-projects.json'), 'utf8')) as { projects: { id: string }[] };
  const drawn = new Set(built.projects.map((x) => x.id));
  const mi = path.join(root, 'public', 'data', 'massing', 'index.json');
  const modeled = new Set(fs.existsSync(mi) ? (JSON.parse(fs.readFileSync(mi, 'utf8')) as { projects: { project: string }[] }).projects.map((x) => x.project) : []);
  const projects: GapProject[] = v.parsed.map((x) => ({
    id: x.id,
    name: x.name,
    stage: x.stage,
    renderings: new Set([...x.renderings, ...v.renderings.filter((r) => r.project === x.id).map((r) => r.id)]).size,
    onMap: drawn.has(x.id),
    massing: modeled.has(x.id),
  }));
  const areas = JSON.parse(fs.readFileSync(p.areas, 'utf8')) as { complexes: Record<string, { areas: { m2: number }[] }> };
  const fp = (readYaml(p.floorplans) as { floorplans?: { complex_id: string }[] | null }).floorplans ?? [];
  const complexes: GapComplex[] = readComplexes(root).map((c) => ({
    id: c.id,
    name: c.name,
    build_year: c.build_year,
    areas: (areas.complexes[c.id]?.areas ?? []).map((a) => a.m2),
    floorplans: fp.filter((f) => f.complex_id === c.id).length,
  }));
  const text = gapsMarkdown(projects, complexes);
  fs.writeFileSync(p.gapsOut, text);
  console.log(`list:media-gaps: 사업 ${projects.filter((x) => !x.renderings).length}곳 · 아파트 ${complexes.filter((x) => !x.floorplans).length}곳 → ${path.relative(root, p.gapsOut)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) void main();
