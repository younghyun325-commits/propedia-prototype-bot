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
      expect(p.review.status).toBe('검토 전');
      const geo = JSON.parse(read(`data-src/future/${p.geometry.file!}`)) as { type: string; coordinates: unknown };
      expect(geo.type).toBe('Polygon');
      expect(geo.coordinates).toEqual(feature.geometry.coordinates);
      // 좌표 소수 6자리 이하
      for (const c of JSON.stringify(geo.coordinates).match(/\d+\.\d+/g) ?? []) expect(c.split('.')[1]!.length).toBeLessThanOrEqual(6);
    });
    it(`${id}: 숫자는 저장소 기록(gosi.json facts)의 값·쪽 그대로, 쪽 번호 없는 숫자 없음`, () => {
      const nums = ENVELOPE_FIELDS.map((k) => p.envelope[k]).filter((n): n is NonNullable<typeof n> => !!n);
      expect(nums.length).toBeGreaterThan(0);
      for (const n of nums) {
        expect(n.page).toBeGreaterThan(0);
        expect(rec.facts.some((f) => f.value === n.value && f.pdf_page === n.page), `${n.value} p${n.page}`).toBe(true);
      }
      // 원문 주소가 기록에 없으면 지어내지 않는다
      const doc = gosi.documents.find((d) => d.doc_id === rec.doc_id)!;
      expect(p.sources[0]!.url).toBe(doc.source_url);
    });
  }
  it('최고 층수가 없어 둘 다 자료 대기(결과 파일에 세우지 않음)', () => {
    const v = validateFuture(readValidateInput(futurePaths(ROOT), '2026-11-21', { buildings: false }));
    expect(v.errors).toEqual([]);
    expect(v.ready.map((x) => x.id)).toEqual([]);
    expect(v.pending.map((x) => [x.id, x.missing])).toEqual(IDS.map((id) => [id, ['최고 층수(envelope.max_floors)']]));
    const out = JSON.parse(read('public/data/gangnam/future-projects.json')) as { counts: { projects: number; pending: number }; pending: { id: string; geometry_source: string }[] };
    expect(out.counts).toMatchObject({ projects: 0, pending: 2 });
    expect(out.pending.every((x) => x.geometry_source === 'existing-layer:propedia_projects')).toBe(true);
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
