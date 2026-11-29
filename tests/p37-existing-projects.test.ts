/**
 * P37 A-3 지금 지도 사업 2곳(한양7차·대청마을 모아타운)을 미래 자료 체계로 옮긴 초안.
 * - 사업 파일 형식 통과, 도형 = 지금 레이어(propedia_projects) 도형 그대로
 * - 숫자는 저장소에 출처·쪽 번호가 함께 기록된 것만(gosi.json projects[].facts와 값·쪽이 같음), 쪽 번호 없는 숫자 없음
 * - 최고 층수가 없어 자료 대기(결과 파일에 세우지 않음), 등록함 고시는 저장소 기록(gosi.json 문서)과 번호·날짜·제목이 같음
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { describe, expect, it } from 'vitest';
import { FutureProjectSchema, InboxSchema, ENVELOPE_FIELDS } from '../scripts/future/schema';
import { futurePaths, readValidateInput } from '../scripts/future/io';
import { validateFuture } from '../scripts/future/validate';

const ROOT = process.cwd();
const IDS = ['apgujeong-6-1-hanyang7', 'ilwon-daecheong-north-moatown'] as const;
const read = (rel: string) => fs.readFileSync(path.join(ROOT, ...rel.split('/')), 'utf8');
const layer = JSON.parse(read('public/data/map/layers/propedia_projects.geojson')) as {
  features: { properties: { project_key: string; doc_ids: string[] }; geometry: { coordinates: unknown } }[];
};
const gosi = JSON.parse(read('public/data/gangnam/gosi.json')) as {
  documents: { doc_id: string; gosi_no: string; published_at: string; title: string; source_url: string | null }[];
  projects: { project_key: string; doc_id: string; facts: { value: unknown; pdf_page: number }[] }[];
};

describe('P37 A-3 지금 사업 2곳 초안', () => {
  for (const id of IDS) {
    const p = FutureProjectSchema.parse(YAML.parse(read(`data-src/future/${id}.yaml`)));
    const feature = layer.features.find((f) => f.properties.project_key === id)!;
    const rec = gosi.projects.find((x) => x.project_key === id)!;
    it(`${id}: 형식 통과, 도형은 지금 레이어에서 그대로(existing-layer:propedia_projects)`, () => {
      expect(feature).toBeTruthy();
      expect(p.geometry.source).toBe('existing-layer:propedia_projects');
      // P38: 한양7차는 영현님이 원문 대조를 끝냄(cd6c877 "한양7차 고시 숫자 검토 끝"), 모아타운은 검토 전
      expect(p.review.status).toBe(id === 'apgujeong-6-1-hanyang7' ? '검토 끝' : '검토 전');
      if (p.review.status === '검토 끝') expect(p.review.by && p.review.on).toBeTruthy();
      const geo = JSON.parse(read(`data-src/future/${p.geometry.file!}`)) as { type: string; coordinates: unknown };
      expect(geo.type).toBe('Polygon');
      expect(geo.coordinates).toEqual(feature.geometry.coordinates);
      // 좌표 소수 6자리 이하
      for (const c of JSON.stringify(geo.coordinates).match(/\d+\.\d+/g) ?? []) expect(c.split('.')[1]!.length).toBeLessThanOrEqual(6);
    });
    it(`${id}: 숫자는 저장소 기록(gosi.json facts)·PDF 추출 후보의 값·쪽, 또는 사람이 원문과 대조(검토 끝), 쪽 번호 없는 숫자 없음`, () => {
      const nums = ENVELOPE_FIELDS.map((k) => [k, p.envelope[k]] as const).filter((x): x is readonly [typeof x[0], NonNullable<typeof x[1]>] => !!x[1]);
      expect(nums.length).toBeGreaterThan(0);
      // P38: 영현님이 PDF를 넣고 gosi:extract를 돌려 후보 파일(<등록함 id>.extract.json)이 생겼다
      const ext = JSON.parse(read(`data-src/future/${p.sources[0]!.gosi_ref}.extract.json`)) as { fields: Record<string, { candidates: { value: number; page: number }[] }> };
      for (const [k, n] of nums) {
        expect(n.page).toBeGreaterThan(0);
        const inFacts = rec.facts.some((f) => f.value === n.value && f.pdf_page === n.page);
        const inExtract = (ext.fields[k]?.candidates ?? []).some((c) => c.value === n.value && c.page === n.page);
        expect(inFacts || inExtract || p.review.status === '검토 끝', `${n.value} p${n.page}`).toBe(true);
      }
      // 원문 주소가 기록에 없으면 지어내지 않는다
      const doc = gosi.documents.find((d) => d.doc_id === rec.doc_id)!;
      expect(p.sources[0]!.url).toBe(doc.source_url);
    });
  }
  it('한양7차는 최고 층수가 채워져 결과 파일에 세우고, 모아타운은 최고 층수가 없어 자료 대기(P38: 도곡개포한신도 자료 대기, P41-B: 은마는 구역 도형이 들어가 세움)', () => {
    // P63-0: 조감도 확인일(은마 2026-11-28 · P63-2d 도곡 2026-11-30)보다 앞선 날을 "오늘"로 주면 D242 미래 날짜 검사에 걸린다
    const v = validateFuture(readValidateInput(futurePaths(ROOT), '2026-11-30', { buildings: false }));
    expect(v.errors).toEqual([]);
    // P61-2 도곡개포한신도 구역 도형(결정도 따라 그림)이 들어가 세움
    expect(v.ready.map((x) => x.id)).toEqual(['apgujeong-6-1-hanyang7', 'daechi-eunma', 'dogok-gaepo-hanshin']);
    expect(v.pending.filter((x) => (IDS as readonly string[]).includes(x.id)).map((x) => [x.id, x.missing])).toEqual([
      ['ilwon-daecheong-north-moatown', ['최고 층수(envelope.max_floors)']],
    ]);
    const out = JSON.parse(read('public/data/gangnam/future-projects.json')) as { counts: { projects: number; pending: number }; pending: { id: string; geometry_source: string }[] };
    // P63-0 §5 개수는 검사 결과에서(위 ready 목록은 이 사업들의 상태를 보는 것이라 일부러 고정)
    expect(out.counts).toMatchObject({ projects: v.ready.length, pending: v.pending.length });
    expect(out.pending.find((x) => x.id === 'ilwon-daecheong-north-moatown')?.geometry_source).toBe('existing-layer:propedia_projects');
  });
  it('등록함 고시는 저장소 기록(gosi.json 문서)과 번호·날짜·제목이 같다', () => {
    const inbox = InboxSchema.parse(YAML.parse(read('data-src/manual/gosi-inbox.yaml')));
    for (const [gid, doc] of [['gn-2026-2347', 'D1'], ['gn-2026-1034', 'D9']] as const) {
      const g = inbox.find((x) => x.id === gid)!;
      const d = gosi.documents.find((x) => x.doc_id === doc)!;
      expect([g.gosi_no, g.date, g.title, g.url]).toEqual([d.gosi_no, d.published_at, d.title, d.source_url]);
      expect(g.pdf_file).toBe(`data-src/raw/gosi/${gid}.pdf`);
    }
  });
});
