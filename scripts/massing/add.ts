/**
 * P60 §2 `npm run add:massing -- <사업 id>`: data-src/manual/massing/<사업 id>.yaml 빈 틀을 만든다(네트워크 없음).
 * - 사업 id는 미래 사업 파일(data-src/future/<id>.yaml)에 있어야 한다. 이미 있으면 만들지 않는다(사람이 고친 글·주석을 덮지 않음).
 * - 원본 그림은 data-src/manual/massing/_sources/<사업 id>/에 둔다(git 제외). 순서는 docs/plan/briefs/P60.md §2·§7.
 * 핵심은 순수 함수 massingTemplate(글을 만든다), 테스트가 같은 함수를 쓴다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * P63-1 결정 I: 기본 confirmed: false. confirmed = true(`--confirmed`, 영현이 원문을 직접 확인했을 때만 — Claude는 쓰지 않음)면
 * status: confirmed · confirmed: true · checked_on: 오늘 · checked_by: 영현.
 */
export function massingTemplate(project: string, today: string, confirmed = false): string {
  return [
    `# P60 계획 모형 기록 — ${project}. 사람이 고치는 파일(build:massing은 덮어쓰지 않음). 원본 그림은 _sources/${project}/(git 제외)`,
    `project: ${project}`,
    ...(confirmed
      ? ['status: confirmed', 'confirmed: true               # --confirmed(영현 확인)', `checked_on: ${today}`, 'checked_by: 영현']
      : ['status: draft                 # draft | confirmed', 'confirmed: false              # H-61 뒤 영현만 true(checked_on·checked_by와 함께) — Claude는 --confirmed를 쓰지 않는다']),
    'lod: 1                        # 0 | 1 | 1.5',
    'plan_stage: unknown           # concept(구상안 예시 배치) | notice(정비계획 결정고시) | approved(사업시행인가 이후) | unknown — D234',
    'traced_by: claude             # claude | 영현 | 기타',
    `traced_on: ${today}`,
    'sources:',
    '  - id: s1',
    '    kind: site_plan           # site_plan | rendering | notice_table',
    '    title: "(배치도 제목)"',
    '    publisher: "(기관·조합)"',
    '    url: null                 # https://… (원문 주소, 그림 주소 아님)',
    '    date: null',
    `    local_file: _sources/${project}/site-plan.png   # git 제외, 없어도 됨`,
    'georef:',
    '  source: s1',
    '  method: zone_boundary_fit   # zone_boundary_fit | control_points',
    '  transform: similarity       # similarity | affine(점 6개 이상이고 오차가 30% 넘게 줄면 스크립트가 affine을 고름)',
    '  control_points:             # 그림 픽셀 ↔ [경도, 위도], 4개 이상(구역 모서리)',
    '    - { px: [0, 0], lnglat: [127.0, 37.5], note: "구역 북서 모서리" }',
    '    - { px: [0, 0], lnglat: [127.0, 37.5], note: "구역 북동 모서리" }',
    '    - { px: [0, 0], lnglat: [127.0, 37.5], note: "구역 남동 모서리" }',
    '    - { px: [0, 0], lnglat: [127.0, 37.5], note: "구역 남서 모서리" }',
    'floor_height_m: 3.0           # 고시 최고 높이·최고 층수가 둘 다 있으면 쓰지 않음(높이 ÷ 층수, D231)',
    'notice:',
    '  max_floors: null            # 고시 최고층수(출처 source)',
    '  max_height_m: null          # 고시 최고 높이(m)',
    '  building_count: null        # 고시 동 수(있으면 탑 동 수와 같아야 함)',
    '  coverage_ratio: null        # 고시 건폐율 상한(0~1, 기준 = 획지·대지 면적, D232)',
    '  lot_area_m2: null           # 획지(대지) 면적(㎡, 고시 획지 표) — 있으면 건폐율을 이 면적으로 검사',
    '  households: null            # 기록만(화면에 안 씀)',
    '  source: null                # 고시 표 출처 id(kind: notice_table)',
    'buildings:',
    '  - id: "101"',
    '    part: tower               # tower | podium | facility',
    '    footprint_px: [[0, 0], [10, 0], [10, 10], [0, 10]]   # 4~16점, 시계 방향, 닫지 않음',
    '    floors: 1',
    '    floors_source: unknown    # notice | site_plan(배치도 표기) | rendering_estimate | unknown(고시 최고층수로 통일)',
    '    base_floors: 0            # 저층부 위 탑이면 시작 층',
    '    note: ""                  # 조감도로 어림한 근거 등',
    '',
  ].join('\n');
}

function main(): void {
  const args = process.argv.slice(2);
  const confirmed = args.includes('--confirmed');
  const id = args.find((a) => !a.startsWith('--'));
  if (!id) {
    console.log('사용법: npm run add:massing -- <사업 id> [--confirmed]\n--confirmed: 영현이 원문을 직접 확인했을 때만 쓰세요. Claude는 쓰지 않습니다.');
    process.exit(1);
  }
  const root = process.cwd();
  if (!fs.existsSync(path.join(root, 'data-src', 'future', `${id}.yaml`))) {
    console.log(`사업 id ${id}가 미래 사업 파일(data-src/future/)에 없어요`);
    process.exit(1);
  }
  const dir = path.join(root, 'data-src', 'manual', 'massing');
  const f = path.join(dir, `${id}.yaml`);
  if (fs.existsSync(f)) {
    console.log(`이미 있어요: ${path.relative(root, f)}`);
    process.exit(1);
  }
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
  const text = massingTemplate(id, today, confirmed);
  fs.mkdirSync(path.join(dir, '_sources', id), { recursive: true });
  fs.writeFileSync(f, text);
  console.log(`만들었어요: ${path.relative(root, f)} (원본 그림은 data-src/manual/massing/_sources/${id}/ — git 제외)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
