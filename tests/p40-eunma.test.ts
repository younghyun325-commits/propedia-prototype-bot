/**
 * P40 A-3 은마 고시 숫자(영현님이 원문에서 확인한 값, PDF 쪽 번호): 사업 파일 형식 통과, 숫자 6개와 쪽, 출처 = 등록함 seoul-2025-655(s1),
 * 검토 상태(검토 전 또는 영현님이 끝낸 검토 끝), 구역 도형이 없어 결과 파일에는 "자료 대기"(구역 도형만 빠짐), 두 고시(결정 변경·경미한 변경)가 같은 사업에 이어짐.
 * 큰 PDF·글자 파일은 읽지 않는다(사업 파일·등록함·결과 파일만).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { FutureProjectSchema } from '../scripts/future/schema';

const ROOT = process.cwd();
// 작은 글 파일만(등록함 yaml은 p37-existing-projects와 같은 방법으로 읽음 — GIS 원본·건물 파일은 읽지 않음, p35-verify-steps)
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const project = FutureProjectSchema.parse(parse(read('data-src/future/daechi-eunma.yaml')));
const inbox = parse(read('data-src/manual/gosi-inbox.yaml')) as { id: string; gosi_no: string; projects: string[]; pdf_sha256: string | null }[];
const built = JSON.parse(read('public/data/gangnam/future-projects.json')) as {
  projects: { id: string }[];
  pending: { id: string; missing: string[] }[];
};

describe('P40 A-3 은마 사업 파일', () => {
  it('숫자 6개 = 영현님 확인값, 쪽 번호(10쪽 변경 표 · 1쪽 정비구역 조서), 출처 s1 = seoul-2025-655', () => {
    const e = project.envelope;
    expect(e.max_floors).toEqual({ value: 49, source: 's1', page: 10 });
    expect(e.height_m).toEqual({ value: 183.0, source: 's1', page: 10 });
    expect(e.far_percent).toEqual({ value: 331.94, source: 's1', page: 10 });
    expect(e.bcr_percent).toEqual({ value: 50, source: 's1', page: 10 });
    // P41 A-3: 세대수에 메모 칸(note)이 더해졌다 — 값·출처·쪽은 그대로
    expect(e.households).toEqual({ value: 5893, source: 's1', page: 10, note: '건축위원회 심의에서 최종 결정' });
    expect(e.area_m2).toEqual({ value: 243552.6, source: 's1', page: 1 });
    expect(project.sources.find((s) => s.id === 's1')?.gosi_ref).toBe('seoul-2025-655');
  });
  // P41-0: 영현님이 검토를 끝냄(4d4d231). 검토 상태는 사람이 바꾸는 값이라 '검토 전'·'검토 끝' 둘 다 받고, 검토 끝이면 누가·언제를 요구한다.
  it('검토 상태: 검토 전 또는 검토 끝(검토 끝이면 by·on(YYYY-MM-DD) 있음)', () => {
    expect(['검토 전', '검토 끝']).toContain(project.review.status);
    if (project.review.status === '검토 끝') {
      expect(project.review.by ?? '').not.toBe('');
      expect(String(project.review.on ?? '')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  // P41-B: 구역 도형이 들어가 자료 대기에서 빠짐(도형 자체 검사는 tests/p41b-eunma-geometry)
  it('구역 도형 있음 → 결과 파일에 그려지는 사업, 자료 대기에 없음', () => {
    expect(project.geometry.file).toBe('geometry/daechi-eunma.geojson');
    expect(built.projects.map((p) => p.id)).toContain('daechi-eunma');
    expect(built.pending.find((w) => w.id === 'daechi-eunma')).toBeUndefined();
  });
  it('등록함: 서울특별시고시 제2025-655호 해시 기록, 경미한 변경(강남구고시 제2026-80호)도 같은 사업', () => {
    const a = inbox.find((x) => x.gosi_no === '서울특별시고시 제2025-655호')!;
    expect(a.pdf_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(a.projects).toEqual(['daechi-eunma']);
    expect(inbox.find((x) => x.gosi_no === '강남구고시 제2026-80호')!.projects).toEqual(['daechi-eunma']);
    expect(project.sources.map((s) => s.gosi_ref)).toEqual(['seoul-2025-655', 'gn-2026-80']);
  });
});
