/**
 * P35 A-1·A-3: verify가 느려지지 않게(테스트가 큰 건물 파일·GIS 원본을 읽지 않음, 화면 없는 테스트는 node 환경),
 * 단계별 시간 표, 줄바꿈 검사(CRLF가 있으면 실패)와 .gitattributes LF 고정.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { crlfOffenders, hasCrlf, parseEolLine } from '../scripts/check-eol';
import { VERIFY_STEPS, timingTable } from '../scripts/verify';

const ROOT = path.resolve(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');

describe('P35 A-1 테스트는 큰 건물 파일·GIS 원본을 읽지 않는다(작은 표본만)', () => {
  const testFiles = [
    ...fs.readdirSync(path.join(ROOT, 'tests')).filter((f) => /\.test\.tsx?$/.test(f)).map((f) => path.join('tests', f)),
  ];
  it('tests/*에 동별 건물 파일(public/data/gangnam/buildings/*.geojson)·GIS 원본(data-src/manual)을 여는 코드가 없다', () => {
    // 파일을 여는 호출(readFileSync·readdirSync·createReadStream·existsSync)의 경로 인자에 동별 건물 폴더·GIS 원본이 있으면 실패
    // (tests/fixtures의 작은 표본은 괜찮다)
    const opens = /(readFileSync|readdirSync|createReadStream|existsSync)\(([^)]*)\)/g;
    const bad = testFiles.filter((f) =>
      [...read(f).matchAll(opens)].some(([, , arg = '']) => {
        if (/FIX\b|fixtures/.test(arg)) return false;
        return /'gangnam',\s*'buildings'|gangnam\/buildings/.test(arg) || /'manual'|data-src\/manual/.test(arg) || /AL_D010/.test(arg);
      }),
    );
    expect(bad).toEqual([]);
  });
  it('화면 없는 .ts 테스트는 node 환경, .tsx만 jsdom(vite.config.ts projects)', () => {
    const v = read('vite.config.ts');
    expect(v).toMatch(/name: 'node', environment: 'node', include: \['src\/\*\*\/\*\.test\.ts', 'tests\/\*\*\/\*\.test\.ts'\]/);
    expect(v).toMatch(/name: 'dom', environment: 'jsdom', include: \['src\/\*\*\/\*\.test\.tsx', 'tests\/\*\*\/\*\.test\.tsx'\]/);
    // 시간 제한은 늘리지 않았다(30초 그대로)
    expect(v).toMatch(/testTimeout: 30_000/);
  });
  it('skip으로 덮지 않았다: P35 테스트 파일에 .skip·.todo가 없다', () => {
    const p35 = testFiles.filter((f) => /p35-/.test(f));
    expect(p35.length).toBeGreaterThan(0);
    for (const f of p35) expect(read(f), f).not.toMatch(/\b(it|describe|test)\.(skip|todo)\(/);
  });
});

describe('P35 A-1 verify 단계별 시간 표', () => {
  it('단계 순서(P63-0부터 MCP 묶음 확인 먼저, 그다음 줄바꿈 검사)', () => {
    expect(VERIFY_STEPS.map((s) => s.name)).toEqual([
      'build:mcp --check', // P42 A-6 · P63-0 §6 맨 앞
      'build:server --check', // A08-2 서버 함수 묶음
      'check:eol',
      'lint',
      'test',
      'build',
      'check:dist --strict',
      'check:secrets',
      'review:expected --check',
      'future:check', // P36 C-3
      'check:persona-rules', // P53 4-3
      'check:media', // P57 2-2
      'check:land-price', // P58 3-4
      'check:massing', // P60 §4
      'check:complexes', // A03
      'review:listup --check', // A04
      'build:estimates-recent --check', // DS14-C D639
      'copy:plain', // DS2
      'copy:budget', // DS2
      'copy:sentence', // DS5-1 D462
    ]);
    expect(JSON.parse(read('package.json')).scripts.verify).toBe('tsx scripts/verify.ts');
  });
  it('표: 단계·시간·결과 + 합계', () => {
    const t = timingTable([
      { name: 'lint', sec: 20.04, ok: true },
      { name: 'test', sec: 60, ok: false },
    ]);
    expect(t).toContain('| lint | 20.0 | 통과 |');
    expect(t).toContain('| test | 60.0 | 실패 |');
    expect(t).toContain('| 합계 | 80.0 | |');
  });
});

describe('P35 A-3 줄바꿈 지키기', () => {
  it('git ls-files --eol 한 줄 해석(경로에 공백이 있어도)', () => {
    expect(parseEolLine('i/lf    w/crlf  attr/text=auto eol=lf \tdocs/a b.md')).toEqual({
      index: 'i/lf',
      worktree: 'w/crlf',
      attr: 'attr/text=auto',
      file: 'docs/a b.md',
    });
    expect(parseEolLine('')).toBeNull();
  });
  it('색인·작업 트리 어느 쪽이든 CRLF·mixed면 잡고, -text(바이트 그대로 두는 파일)는 뺀다', () => {
    const rows = [
      { index: 'i/lf', worktree: 'w/lf', attr: 'attr/text', file: 'ok.ts' },
      { index: 'i/lf', worktree: 'w/crlf', attr: 'attr/text', file: 'work.ts' },
      { index: 'i/crlf', worktree: 'w/crlf', attr: 'attr/text', file: 'both.md' },
      { index: 'i/mixed', worktree: 'w/mixed', attr: 'attr/text', file: 'mixed.json' },
      { index: 'i/crlf', worktree: 'w/crlf', attr: 'attr/-text', file: 'public/data/map/x.json' },
    ];
    expect(crlfOffenders(rows)).toEqual([
      { file: 'work.ts', where: ['작업 트리'] },
      { file: 'both.md', where: ['색인', '작업 트리'] },
      { file: 'mixed.json', where: ['색인', '작업 트리'] },
    ]);
  });
  it('새 파일 내용 검사: \\r\\n이 있으면 참, 이진 파일(NUL)은 건너뜀', () => {
    expect(hasCrlf(Buffer.from('a\r\nb'))).toBe(true);
    expect(hasCrlf(Buffer.from('a\nb'))).toBe(false);
    expect(hasCrlf(Buffer.from([0, 13, 10]))).toBe(false);
  });
  it('.gitattributes가 소스 확장자를 LF로 고정한다(ts·tsx·json·yaml·md·css·mjs·cjs)', () => {
    const ga = read('.gitattributes');
    for (const ext of ['ts', 'tsx', 'json', 'yaml', 'md', 'css', 'mjs', 'cjs']) expect(ga).toMatch(new RegExp(`^\\*\\.${ext} text eol=lf$`, 'm'));
  });
  it('verify·pre-commit 훅(verify:quick)이 줄바꿈 검사를 돈다', () => {
    const s = JSON.parse(read('package.json')).scripts as Record<string, string>;
    expect(s['check:eol']).toBe('tsx scripts/check-eol.ts');
    expect(s['verify:quick']).toMatch(/^npm run check:eol && /);
  });
});
