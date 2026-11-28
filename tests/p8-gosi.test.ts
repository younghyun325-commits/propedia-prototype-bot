/**
 * P8 B 계획·사업 고시 가져오기: 범위 펼치기 5종, 제외(근거 실패·검수 필요·순위 없는 배경), 좌표 키 없음,
 * 기한 open/ended 경계, 단지 연결 두 방식, summary 금지어 → null, 저장소 없음 → 건너뛰기.
 */
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  expandScope,
  findCoordKeys,
  jibunToPnu,
  linkComplexes,
  transformGosi,
  type BjdRow,
  type Extraction,
  type ExtractionItem,
  type PrototypeDb,
} from '../scripts/gosi/transform';
import {
  GOSI_GZIP_MAX,
  findPretotypeDir,
  parseBjdCsv,
  parseStageTemplates,
} from '../scripts/import-gosi';
import { GosiFileSchema, deadlineState } from '../src/data/gosi';
import { forbiddenIn } from '../src/lib/wording';

const BJD: BjdRow[] = [
  { bjd_code: '1168010600', dong_name: '대치동', saenghwal: '대치·도곡' },
  { bjd_code: '1168011800', dong_name: '도곡동', saenghwal: '대치·도곡' },
  { bjd_code: '1168011000', dong_name: '압구정동', saenghwal: '압구정·청담' },
  { bjd_code: '1168011400', dong_name: '일원동', saenghwal: '개포·일원' },
];

describe('범위 펼치기', () => {
  it('SIDO → city_wide(동에 붙이지 않음)', () => {
    expect(expandScope('SIDO', ['11'], BJD)).toEqual({ basis: 'city_wide', bjd_codes: [] });
  });
  it('SGG(강남구) → 모든 법정동, 다른 구면 없음', () => {
    expect(expandScope('SGG', ['11680'], BJD).bjd_codes).toHaveLength(4);
    expect(expandScope('SGG', ['11680'], BJD).basis).toBe('sgg_all');
    expect(expandScope('SGG', ['11650'], BJD).bjd_codes).toEqual([]);
  });
  it('SAENGHWAL → 같은 생활권 동', () => {
    expect(expandScope('SAENGHWAL', ['대치·도곡'], BJD)).toEqual({
      basis: 'saenghwal',
      bjd_codes: ['1168010600', '1168011800'],
    });
  });
  it('BJD → 그대로(강남구 코드표에 있는 것만)', () => {
    expect(expandScope('BJD', ['1168011000', '9999999999'], BJD)).toEqual({
      basis: 'bjd',
      bjd_codes: ['1168011000'],
    });
  });
  it('PARCEL → PNU 앞 10자리(중복 제거)', () => {
    expect(expandScope('PARCEL', ['1168011400106190000', '1168011400106380014'], BJD)).toEqual({
      basis: 'parcel_prefix',
      bjd_codes: ['1168011400'],
    });
  });
});

describe('기한 상태(P9: 화면을 보는 날짜 기준, deadlineState)', () => {
  it('마감일 당일은 open, 다음 날 ended', () => {
    const d = { starts_on: null, due_on: '2026-11-06' };
    expect(deadlineState(d, '2026-11-05')).toBe('open');
    expect(deadlineState(d, '2026-11-06')).toBe('open');
    expect(deadlineState(d, '2026-11-07')).toBe('ended');
  });
});

const item = (p: Partial<ExtractionItem> & { item_key: string }): ExtractionItem => ({
  item_type: 'notice',
  title: '제목',
  summary: '요약',
  scope_type: 'BJD',
  scope_ref: ['1168011000'],
  scope_note: null,
  pdf_page: 1,
  evidence: '원문 문장',
  effective_from: null,
  effective_to: null,
  target_note: null,
  needs_review: false,
  tier: 'applies',
  tier_class: 'a',
  reference_rank: null,
  ...p,
});

function fixture(items: ExtractionItem[], extra: Partial<PrototypeDb> = {}) {
  const ex: Extraction = {
    doc_id: 'D1',
    extracted_at: '2026-10-25T10:00:00+09:00',
    document: { title: '문서', gosi_no: '공고 제1호', published_at: '2026-10-06' },
    items,
    projects: [
      {
        project_key: 'p1',
        name: '사업1',
        project_type: 'rebuild',
        representative_jibun: { dong: '압구정동', main: 527, sub: 0, san: false },
        deadlines: [
          { kind: 'public_review', title: '공람', starts_on: '2026-10-06', due_on: '2026-11-06' },
        ],
        related_history: [],
        lat: 37.5,
        lon: 127.0,
        coord_source: 'vworld',
      },
    ],
  };
  const db: PrototypeDb = {
    build_at: '2026-10-26',
    documents: [
      { doc_id: 'D1', short_title: '짧은 제목', source_name: '강남구 구보', source_url: null },
    ],
    evidence_ok: Object.fromEntries(items.map((i) => [i.item_key, !i.item_key.includes('bad')])),
    projects: [
      {
        project_key: 'p1',
        track: 'unknown',
        bjd_code: '1168011000',
        sub_stage_code: 'RB02',
        stage_as_of: '2026-10-06',
        stage_doc_id: 'D1',
        sub_status: null,
        stage_note: null,
      },
    ],
    facts: [
      {
        project_key: 'p1',
        seq: 1,
        label: '면적',
        value: '22123.6',
        unit: '㎡',
        evidence: 'e',
        evidence_ok: true,
        pdf_page: 1,
      },
      {
        project_key: 'p1',
        seq: 2,
        label: '근거 실패 수치',
        value: '1',
        unit: null,
        evidence: 'e',
        evidence_ok: false,
        pdf_page: 1,
      },
    ],
    parcels: [],
    review_queue: [],
    page_paths: {},
    ...extra,
  };
  return { ex, db };
}

const run = (items: ExtractionItem[], extra: Partial<PrototypeDb> = {}, builtOn = '2026-11-06') => {
  const { ex, db } = fixture(items, extra);
  return transformGosi({
    extractions: [ex],
    db,
    bjd: BJD,
    stageLabels: [{ project_type: 'rebuild', code: 'RB02', title: '정비계획 입안·주민공람' }],
    stageLabelsFrom: 'seed/stage_templates.yaml',
    complexes: [
      { complex_id: 'kapt:H7', pnu: '1168011000105280000' },
      { complex_id: 'kapt:REP', pnu: '1168011000105270000' },
    ],
    builtOn,
    generatedAt: '2026-11-15T00:00:00Z',
    repo: 'propedia-pretotype-main',
    commit: 'abc',
  });
};

describe('항목 제외와 건수', () => {
  it('근거 실패·검수 필요·순위 없는 배경은 빼고 사유별로 센다, 순위 있는 배경은 가져온다', () => {
    const r = run([
      item({ item_key: 'D1-01' }),
      item({ item_key: 'D1-bad' }),
      item({ item_key: 'D1-02', needs_review: true }),
      item({ item_key: 'D1-03', tier: 'background', tier_class: null, reference_rank: null }),
      item({ item_key: 'D1-04', tier: 'background', tier_class: null, reference_rank: 1 }),
    ]);
    expect(r.file.excluded).toEqual({
      evidence_fail: 1,
      needs_review: 1,
      background_unranked: 1,
      manual_rejected: 0,
    });
    expect(r.file.items.map((i) => i.item_key)).toEqual(['D1-01', 'D1-04']);
    expect(GosiFileSchema.safeParse(r.file).success).toBe(true);
  });

  it('city_wide·by_bjd·scope_basis를 남긴다', () => {
    const r = run([
      item({ item_key: 'D1-01', scope_type: 'SIDO', scope_ref: ['11'] }),
      item({ item_key: 'D1-02', scope_type: 'SAENGHWAL', scope_ref: ['개포·일원'] }),
    ]);
    expect(r.file.city_wide).toEqual(['D1-01']);
    expect(r.file.by_bjd['1168011400']!.item_keys).toEqual(['D1-02']);
    expect(r.file.items[1]!.scope_basis).toBe('saenghwal');
  });

  it('summary에 쓰면 안 되는 말이 있으면 빌드를 막지 않고 null + 경고', () => {
    const r = run([
      item({ item_key: 'D1-01', summary: '이 지역의 큰 호재다' }),
      item({ item_key: 'D1-02', summary: '용도지역을 바꾸는 안이다' }),
    ]);
    expect(r.file.items[0]!.summary).toBeNull();
    expect(r.file.items[1]!.summary).toBe('용도지역을 바꾸는 안이다');
    expect(r.summaryNulled).toEqual([{ item_key: 'D1-01', words: ['호재'] }]);
    expect(r.warnings.some((w) => w.includes('D1-01'))).toBe(true);
    // 원문(evidence·title)은 검사하지 않는다
    const r2 = run([item({ item_key: 'D1-01', title: '수혜 지역 지정', evidence: '수혜' })]);
    expect(r2.file.items[0]!.title).toBe('수혜 지역 지정');
  });
});

describe('사업·좌표·단지 연결', () => {
  it('좌표 키(lat·lon·coord_source)를 결과에 옮기지 않는다', () => {
    const r = run([item({ item_key: 'D1-01' })]);
    expect(findCoordKeys(r.file)).toEqual([]);
    expect(findCoordKeys({ a: [{ lat: 1 }], coord_source: 'x' })).toEqual([
      '.a[0].lat',
      '.coord_source',
    ]);
  });

  it('단계 이름표·근거 확인된 수치만·기한 상태', () => {
    const p = run([], {}, '2026-11-06').file.projects[0]!;
    expect(p.stage_label).toBe('정비계획 입안·주민공람');
    expect(p.facts.map((f) => f.label)).toEqual(['면적']);
    expect(p.facts[0]!.value).toBe(22123.6);
    // P9: 파일에는 날짜만 담고 상태는 화면에서 계산한다
    expect(p.deadlines[0]).not.toHaveProperty('status');
    expect(deadlineState(p.deadlines[0]!, '2026-11-06')).toBe('open');
    expect(deadlineState(p.deadlines[0]!, '2026-11-07')).toBe('ended');
  });

  it('필지 목록이 없으면 대표 지번 → PNU로 연결(representative_only)', () => {
    expect(jibunToPnu({ dong: '압구정동', main: 527, sub: 0, san: false }, BJD)).toBe(
      '1168011000105270000',
    );
    expect(jibunToPnu({ dong: '없는동', main: 1, sub: 0, san: false }, BJD)).toBeNull();
    const r = run([]);
    expect(r.file.complex_links).toEqual([
      {
        complex_id: 'kapt:REP',
        project_key: 'p1',
        link_basis: 'representative_only',
        pnu: '1168011000105270000',
        verified: false,
      },
    ]);
  });

  it('필지 목록이 있으면 그 PNU로(필지 표 > 도면 읽기 > 대표 지번, 한 쌍에 하나)', () => {
    const r = run([], {
      parcels: [
        {
          project_key: 'p1',
          pnu: '1168011000105270000',
          basis: 'representative_only',
          verified: false,
        },
        { project_key: 'p1', pnu: '1168011000105280000', basis: 'map_reading', verified: false },
      ],
    });
    expect(r.file.complex_links.map((l) => [l.complex_id, l.link_basis])).toEqual([
      ['kapt:H7', 'map_reading'],
      ['kapt:REP', 'representative_only'],
    ]);
    const links = linkComplexes(
      [{ project_key: 'p1', representative_pnu: null }],
      [
        { project_key: 'p1', pnu: '1168011000105280000', basis: 'map_reading' },
        { project_key: 'p1', pnu: '1168011000105280000', basis: 'jibun_table' },
      ],
      [{ complex_id: 'kapt:H7', pnu: '1168011000105280000' }],
    );
    expect(links.map((l) => l.link_basis)).toEqual(['parcel_table']);
  });
});

describe('저장소 찾기·seed 읽기', () => {
  it('PRETOTYPE_DIR도 이웃 폴더도 없으면 null(건너뛰기)', () => {
    expect(findPretotypeDir({}, '/x/front', () => false)).toBeNull();
  });
  it('PRETOTYPE_DIR가 먼저, 없으면 ../propedia-pretotype-main', () => {
    const dirs = new Set([
      path.resolve('/a/custom'),
      path.resolve('/a/custom/extractions'),
      path.resolve('/x/propedia-pretotype-main'),
      path.resolve('/x/propedia-pretotype-main/extractions'),
    ]);
    const isDir = (p: string) => dirs.has(path.resolve(p));
    expect(findPretotypeDir({ PRETOTYPE_DIR: '/a/custom' }, '/x/front', isDir)).toBe(
      path.resolve('/a/custom'),
    );
    expect(findPretotypeDir({}, '/x/front', isDir)).toBe(
      path.resolve('/x/propedia-pretotype-main'),
    );
  });
  it('bjd_codes.csv(BOM)·stage_templates.yaml(문서 여러 개)', () => {
    expect(
      parseBjdCsv('﻿bjd_code,sgg_code,dong_name,saenghwal\n1168010100,11680,역삼동,역삼·논현\n'),
    ).toEqual([{ bjd_code: '1168010100', dong_name: '역삼동', saenghwal: '역삼·논현' }]);
    const y =
      'project_type: rebuild\nstages:\n  - {seq: 1, code: RB01, title: "재건축진단"}\n---\nproject_type: moa_town\nstages:\n  - {seq: 1, code: MT01, title: "관리계획 고시"}\n';
    expect(parseStageTemplates(y)).toEqual([
      { project_type: 'rebuild', code: 'RB01', title: '재건축진단' },
      { project_type: 'moa_town', code: 'MT01', title: '관리계획 고시' },
    ]);
  });
});

describe('public/data/gangnam/gosi.json', () => {
  const file = path.resolve(__dirname, '../public/data/gangnam/gosi.json');
  // skip 까닭: gosi.json은 import:gosi(원본 프로토타입 필요)로 만들어 새 클론에 없을 수 있다. 다시 켜는 조건: 파일이 있으면 늘 돈다(지금 저장소에 있음 — 건너뛰지 않음)
  it.skipIf(!fs.existsSync(file))('스키마·좌표 키 없음·gzip 150KB 이하·summary 금지어 없음', () => {
    const text = fs.readFileSync(file, 'utf8');
    const g = GosiFileSchema.parse(JSON.parse(text));
    expect(findCoordKeys(JSON.parse(text))).toEqual([]);
    expect(gzipSync(text).length).toBeLessThanOrEqual(GOSI_GZIP_MAX);
    for (const i of g.items) expect(forbiddenIn(i.summary ?? '')).toEqual([]);
    // 쪽 이미지를 옮기지 않았다(P9: 검수 대기 항목의 쪽 경로 문자열 page_path만 허용)
    expect(text).not.toMatch(/"image_url"|"review_queue"/);
    const withoutPaths = JSON.stringify({
      ...g,
      pending_review: g.pending_review.map((p) => ({ ...p, page_path: null })),
    });
    expect(withoutPaths).not.toMatch(/\/pages\//);
    for (const i of g.items)
      expect(i.tier === 'background' ? true : i.tier_class !== null).toBe(true);
  });
});
