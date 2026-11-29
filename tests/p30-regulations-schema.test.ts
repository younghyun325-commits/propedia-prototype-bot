/**
 * P30 C regulations.yaml → regulations.json: 스키마 통과, 3건, 확인 전이면 확인 기록 없음, 날짜 형식, 출처 1개 이상,
 * 빌드 결과 = 커밋된 파일, 틀린 원본은 빌드 실패, 지시 표(C-3) 밖 사실 없음, 쉬운 설명은 날짜·금지어 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import YAML from 'yaml';
import { REGULATION_IDS, RegulationsFileSchema, type Regulation } from '../src/data/regulations';
import { buildRegulations } from '../scripts/build-regulations';
import { GLOSSARY_INDEX } from '../src/config/glossaryTerms';
import { forbiddenIn } from '../src/lib/wording';

const ROOT = path.resolve(__dirname, '..');
const yamlText = fs.readFileSync(path.join(ROOT, 'data-src', 'regulations.yaml'), 'utf8');
const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'regulations.json'), 'utf8')) as unknown;
const file = RegulationsFileSchema.parse(json);
const by = (id: Regulation['id']) => file.regulations.find((r) => r.id === id)!;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

describe('P30 C regulations.json 스키마', () => {
  it('스키마를 통과하고 3건이 모두 한 번씩 있다', () => {
    expect(file.regulations.map((r) => r.id).sort()).toEqual([...REGULATION_IDS].sort());
  });

  it('빌드 결과가 커밋된 regulations.json과 같다(npm run build:regulations)', () => {
    expect(buildRegulations(yamlText)).toEqual(json);
  });

  it('P63-2d H-53 영현 일괄 승인: 3건 모두 verified true + verifiedOn·verifiedBy(일괄 승인 표시)', () => {
    for (const r of file.regulations) {
      expect(r.verified, r.id).toBe(true);
      expect(r.verifiedOn, r.id).toBe('2026-11-30');
      expect(r.verifiedBy, r.id).toContain('일괄 승인');
    }
  });

  it('날짜 형식 YYYY-MM-DD, 출처는 https 주소 1개 이상', () => {
    for (const r of file.regulations) {
      expect(r.asOf).toBe('2026-11-20');
      for (const d of [r.effectiveFrom, r.validUntil]) if (d !== null) expect(d).toMatch(DATE);
      expect(r.sources.length).toBeGreaterThanOrEqual(1);
      for (const s of r.sources) {
        expect(s.url).toMatch(/^https:\/\//);
        if (s.publishedOn) expect(s.publishedOn).toMatch(DATE);
      }
    }
  });

  it('지시 표(C-3) 값 그대로', () => {
    for (const id of ['adjusted-area', 'overheated-district'] as const) {
      const r = by(id);
      expect(r.scope).toEqual({
        label: '서울 25개 구 전체',
        detail: '강남·서초·송파·용산 4개 구는 그 전부터 지정, 나머지 21개 구는 2025-10-16 새로 지정',
        gangnamIncluded: true,
      });
      expect([r.effectiveFrom, r.validUntil]).toEqual(['2025-10-16', null]);
      expect(r.target).toBeUndefined();
      expect(r.obligations).toBeUndefined();
      expect(r.pending).toBe('정부가 지정 유지 여부를 연말까지 검토해 2026년 12월에 결론 낼 예정');
    }
    const p = by('land-permit-seoul-apt');
    expect(p.scope.label).toBe('서울 전역 아파트');
    expect(p.target).toEqual({
      includes: ['아파트', '같은 단지 안에 아파트가 1개 동 이상 있는 연립·다세대'],
      excludes: ['오피스텔', '아파트 단지 밖의 단독·다가구·연립·다세대'],
    });
    expect(p.obligations).toEqual(['허가받아 사면 2년 동안 직접 살아야 함']);
    expect([p.effectiveFrom, p.validUntil]).toEqual(['2025-10-20', '2026-12-31']);
    expect(p.pending).toBe('정부가 연장 여부를 2026년 12월에 결론 낼 예정');
    expect(p.sources.map((s) => s.url)).toContain('https://economist.co.kr/article/view/ecn202510180019');
    // notes는 할 일만("원문 확인 필요: …")
    for (const r of file.regulations) for (const n of r.notes ?? []) expect(n.startsWith('원문 확인 필요')).toBe(true);
  });

  it('쉬운 설명(plain)은 날짜가 없고 금지어가 없고, glossaryId는 용어 사전에 있다', () => {
    const ids = new Set(GLOSSARY_INDEX.map((e) => e.id));
    for (const r of file.regulations) {
      expect(r.plain).not.toMatch(/20\d\d|\d+월|\d{4}-\d{2}/);
      expect(forbiddenIn(r.plain)).toEqual([]);
      expect(forbiddenIn([r.name, r.scope.label, r.scope.detail ?? '', r.pending ?? ''].join(' '))).toEqual([]);
      expect(ids.has(r.glossaryId), r.glossaryId).toBe(true);
    }
  });

  it('틀린 원본은 빌드가 실패한다(확인 기록 없는 verified true, 출처 없음, 날짜 형식, 항목 빠짐, 사실을 적은 notes)', () => {
    const base = YAML.parse(yamlText) as Record<string, unknown>[];
    const bad = (f: (l: Record<string, unknown>[]) => void) => {
      const l = structuredClone(base);
      f(l);
      return () => buildRegulations(YAML.stringify(l));
    };
    // 확인 기록을 지운 verified true(P63-2d: 원본은 verified true라 verifiedOn을 지워 만든다)
    expect(bad((l) => void delete l[0]!.verifiedOn)).toThrow(/verifiedOn/);
    expect(bad((l) => void Object.assign(l[0]!, { verified: false }))).toThrow(/verifiedOn/);
    expect(bad((l) => (l[0]!.sources = []))).toThrow();
    expect(bad((l) => (l[2]!.validUntil = '2026/12/31'))).toThrow();
    expect(bad((l) => void l.pop())).toThrow(/정확히 한 번/);
    expect(bad((l) => (l[0]!.notes = ['입주 기한은 넉 달']))).toThrow(/원문 확인 필요/);
  });
});
