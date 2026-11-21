// P36 C-1 pdfjs 경로 전체(시험 중에 만든 수백 바이트 PDF — 실제 고시 PDF는 저장소에 넣지 않는다).
// 실제 고시 PDF가 등록되면 그 추출 결과 스냅샷(텍스트 JSON)을 tests/fixtures/future/에 두고 여기서 대조한다(지금은 등록된 고시 0건).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildExtract, runExtract } from '../scripts/future/gosi-extract';
import { futurePaths } from '../scripts/future/io';
import { extractPdfText } from '../scripts/future/pdfText';
import { tinyPdf } from './helpers/tinyPdf';
import { FIXTURE_DIR } from './helpers/futureFixture';

describe('P36 PDF 글자 뽑기(pdfjs-dist legacy)', () => {
  it('쪽 번호·줄 순서·갈라진 숫자·스캔본 쪽', async () => {
    const pdf = tinyPdf([
      [
        [72, 760, 'Test notice for the extraction path'],
        [72, 700, 'Max height 1'],
        [141, 700, '20m'],
        [72, 680, 'FAR 299.98% and 1,234 units'],
      ],
      [], // 글자 없는 쪽(스캔본 흉내)
    ]);
    expect(pdf.length).toBeLessThan(4096);
    const pages = await extractPdfText(pdf);
    expect(pages.map((p) => p.page)).toEqual([1, 2]);
    // pdfjs가 'Max height 1'·'20m' 두 조각을 'Max height 1 20m'로 합쳐 주면 joinSplitDigits가 '120m'으로 붙인다
    expect(pages[0]!.lines).toEqual(['Test notice for the extraction path', 'Max height 120m', 'FAR 299.98% and 1,234 units']);
    expect(pages[0]!.scanned).toBe(false);
    expect(pages[1]).toMatchObject({ lines: [], scanned: true });
    const ex = buildExtract({ id: 'fixture-g-001', gosi_no: '가상 고시 제0000-001호' }, 'f'.repeat(64), pages);
    expect(ex.scanned_pages).toEqual([2]);
    expect(ex.pages).toBe(2);
    // 영문 시험 글자라 한글 패턴은 못 찾는다 — 못 찾은 필드를 숨기지 않고 found 0으로 남긴다
    expect(Object.values(ex.fields).every((f) => f.found === 0 && f.decided === null)).toBe(true);
    expect(Object.keys(ex.fields)).toEqual(['max_floors', 'height_m', 'far_percent', 'bcr_percent', 'households', 'area_m2']);
  });

  it('gosi:extract 전체(임시 폴더): 해시 기록 → 쪽별 글자 → 후보 파일 → 사업 파일 채우기 표, 해시가 바뀌면 멈춤', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'p36-extract-'));
    try {
      const w = (rel: string, body: string | Uint8Array) => {
        const f = path.join(root, ...rel.split('/'));
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, body);
      };
      const inboxFile = futurePaths(root).inbox; // 임시 폴더 안 등록함(작은 가상 파일)
      w(path.relative(root, inboxFile).split(path.sep).join('/'), fs.readFileSync(path.join(FIXTURE_DIR, 'gosi-inbox.yaml'), 'utf8'));
      w('data-src/future/fixture-sample.yaml', fs.readFileSync(path.join(FIXTURE_DIR, 'fixture-sample.yaml'), 'utf8'));
      const pdf = tinyPdf([[[72, 760, 'Fixture notice body text for extraction'], [72, 740, 'Height 99m only english']]]);
      w('data-src/raw/gosi/fixture-g-001.pdf', pdf);
      const r = await runExtract(root, 'fixture-g-001');
      expect(r.ok).toBe(true);
      expect(r.lines.join('\n')).toMatch(/max_floors \| 못 찾음 \| - \| fixture-sample 사람 값 유지/);
      const inbox = fs.readFileSync(inboxFile, 'utf8');
      expect(inbox).toMatch(/pdf_sha256: [0-9a-f]{64}/);
      expect(fs.existsSync(path.join(root, 'data-src', 'derived', 'gosi-text', 'fixture-g-001.json'))).toBe(true);
      const ex = JSON.parse(fs.readFileSync(path.join(root, 'data-src', 'future', 'fixture-g-001.extract.json'), 'utf8')) as { pages: number };
      expect(ex.pages).toBe(1);
      // 원본이 바뀌면 멈춘다
      w('data-src/raw/gosi/fixture-g-001.pdf', tinyPdf([[[72, 760, 'Changed notice body text for extraction']]]));
      await expect(runExtract(root, 'fixture-g-001')).rejects.toThrow(/PDF 해시가 등록함 값과 달라요/);
      // PDF가 없으면 자료 대기
      expect((await runExtract(root, 'fixture-g-002')).lines[0]).toMatch(/자료 대기 — PDF가 없어요/);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('실제 고시 추출 스냅샷이 있으면 후보를 다시 계산해 같아야 한다', () => {
    const snaps = fs.existsSync(FIXTURE_DIR) ? fs.readdirSync(FIXTURE_DIR).filter((f) => f.endsWith('.gosi-text.json')) : [];
    for (const f of snaps) {
      const s = JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, f), 'utf8')) as {
        id: string;
        gosi_no: string;
        pdf_sha256: string;
        pages: Parameters<typeof buildExtract>[2];
        expected: unknown;
      };
      expect(buildExtract({ id: s.id, gosi_no: s.gosi_no }, s.pdf_sha256, s.pages).fields, f).toEqual(s.expected);
    }
    expect(snaps.length).toBe(0); // 등록된 실제 고시 0건(P36). 생기면 이 줄을 스냅샷 수로 바꾼다
  });
});
