/**
 * P45 D-1 build:gosi-plain 검사 5가지(각각 실패 경우), 실제 원고 통과, 멱등(실행 시각 없음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPlainFile, charCount, checkPlain, numberTokens, plainTargets, type GosiJson } from '../scripts/gosiPlain/check';
import { GOSI_PLAIN_SOURCE, readPlainYaml } from '../scripts/build-gosi-plain';
import { GosiPlainFileSchema, type GosiPlainEntry } from '../src/data/gosiPlain';

const ROOT = process.cwd();
const GOSI = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'gosi.json'), 'utf8')) as GosiJson;
// 저장소에 들어 있는 작은 원고 파일(GIS 원본 아님)
const PLAIN_YAML = path.join(ROOT, ...GOSI_PLAIN_SOURCE.split('/'));
const ENTRIES = readPlainYaml(fs.readFileSync(PLAIN_YAML, 'utf8'));
const clone = (): GosiPlainEntry[] => JSON.parse(JSON.stringify(ENTRIES));
const checks = (es: GosiPlainEntry[]) => checkPlain(es, GOSI).map((p) => p.check);

describe('P45 build:gosi-plain 검사', () => {
  it('실제 원고는 통과, 대상은 규제 연결(D6·D7·D8) 밖 10건', () => {
    expect(checkPlain(ENTRIES, GOSI)).toEqual([]);
    expect(plainTargets(GOSI)).toEqual(['D1', 'D2', 'D3', 'D4', 'D5', 'D9', 'D10', 'DI-gn-2026-80', 'DI-seoul-2025-655', 'DI-seoul-2026-169']);
    expect(ENTRIES.map((e) => e.doc_id).sort()).toEqual(plainTargets(GOSI).sort());
  });

  it('1: 대상 빠짐·대상 밖 문서(D6)·중복이면 실패', () => {
    const a = clone().filter((e) => e.doc_id !== 'D1');
    expect(checks(a)).toContain(1);
    const b = clone();
    b.push({ ...b[0]!, doc_id: 'D6' });
    expect(checks(b)).toContain(1);
    const c = clone();
    c.push(c[0]!);
    expect(checks(c)).toContain(1);
  });

  it('2: 줄마다 공백 뺀 45자 넘으면 실패', () => {
    const a = clone();
    a[0]!.lines[0]!.text = '가'.repeat(46);
    expect(checks(a)).toContain(2);
    expect(charCount('가 나 다')).toBe(3);
  });

  it('3: 근거에 없는 숫자는 실패(근거에 있으면 통과, 쉼표는 무시)', () => {
    const a = clone();
    const d10 = a.find((e) => e.doc_id === 'D10')!;
    d10.lines[0]!.text = '대치동 507번지 일대의 개발행위허가 제한을 연장한 고시예요.';
    expect(checks(a)).toEqual([3]);
    d10.lines[0]!.text = '대치동 506번지 일대 79,269.1㎡의 개발행위허가 제한이에요.';
    expect(checks(a)).toEqual([]);
    expect(numberTokens('1,149,476㎡과 264.9%')).toEqual(['1149476', '264.9']);
  });

  it('4: 금지어·추가 금지어·날짜 모양이면 실패', () => {
    for (const t of ['호재가 있는 고시예요.', '앞으로 오를 수 있는 곳이에요.', '정비가 예정된 곳이에요.', '추천하는 곳이에요.']) {
      const a = clone();
      a[1]!.lines[0]!.text = t;
      expect(checks(a), t).toContain(4);
    }
    for (const t of ['2026 고시예요.', '4.27부터 적용돼요.', '4월 27일부터예요.']) {
      const a = clone();
      a[1]!.lines[0]!.text = t;
      expect(checks(a), t).toContain(4);
    }
  });

  it('5: gosi.json에 없는 항목·사업, 빈 근거, 검토 끝인데 검토자 없음이면 실패', () => {
    const a = clone();
    a[0]!.lines[0]!.basis = { item_keys: ['D1-99'] };
    expect(checks(a)).toContain(5);
    const b = clone();
    b[0]!.lines[0]!.basis = { projects: ['nowhere'] };
    expect(checks(b)).toContain(5);
    const c = clone();
    c[0]!.lines[0]!.basis = {};
    expect(checks(c)).toContain(5);
    const d = clone();
    // P63-2d: 저장소 원고는 검토 끝(영현) — 검토자를 지우면 실패
    d[0]!.review_status = 'reviewed';
    d[0]!.reviewed_by = null;
    expect(checks(d)).toContain(5);
  });

  it('결과 = 저장소 gosi-plain.json(멱등, 실행 시각 없음), 형식 검사 통과', () => {
    const out = buildPlainFile(ENTRIES, GOSI, 'data-src/manual/gosi-plain.yaml');
    const text = `${JSON.stringify(out, null, 2)}\n`;
    expect(text).toBe(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'gosi-plain.json'), 'utf8'));
    expect(`${JSON.stringify(buildPlainFile(ENTRIES, GOSI, 'data-src/manual/gosi-plain.yaml'), null, 2)}\n`).toBe(text);
    expect(text).not.toMatch(/generated_at|built_on|\d{4}-\d{2}-\d{2}T/);
    expect(GosiPlainFileSchema.safeParse(out).success).toBe(true);
    expect(out.docs).toHaveLength(GOSI.documents.length);
    expect(out.docs.find((d) => d.doc_id === 'D1')!.first_page).toBe(1);
    // gosi.json이 가리키는 첫 쪽(지도 스냅샷의 243쪽은 고시 목록 줄이 자기 쪽으로 연다)
    expect(out.docs.find((d) => d.doc_id === 'D3')!.first_page).toBe(263);
    expect(out.docs.find((d) => d.doc_id === 'DI-seoul-2025-655')!.first_page).toBeNull();
  });
});
