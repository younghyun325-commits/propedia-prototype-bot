/**
 * P38 A-3 편집 규칙 장치(package.json 형식 검사)·A-2 verify 단계별 시간 표(실패한 회차도 실패 단계까지).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { packageJsonFormatProblems } from '../scripts/check-eol';
import { VERIFY_STEPS, timingTable } from '../scripts/verify';

describe('P38 A-3 package.json 형식', () => {
  it('저장소 package.json은 통과', () => {
    expect(packageJsonFormatProblems(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'))).toEqual([]);
  });
  it('sed 수정의 흔한 흔적을 찾는다: 4칸·탭·끝 줄바꿈 없음·두 개·CR·깨진 JSON', () => {
    const ok = `${JSON.stringify({ a: 1, b: { c: [1, 2] } }, null, 2)}\n`;
    expect(packageJsonFormatProblems(ok)).toEqual([]);
    expect(packageJsonFormatProblems(ok.replace(/\n {2}/g, '\n    ')).join()).toMatch(/2칸/);
    expect(packageJsonFormatProblems(ok.replace(/\n {2}/, '\n\t')).join()).toMatch(/탭/);
    expect(packageJsonFormatProblems(ok.trimEnd()).join()).toMatch(/끝 줄바꿈이 없/);
    expect(packageJsonFormatProblems(`${ok}\n`).join()).toMatch(/2개 이상/);
    expect(packageJsonFormatProblems(ok.replace(/\n/g, '\r\n')).join()).toMatch(/CR/);
    expect(packageJsonFormatProblems('{ "a": ').join()).toMatch(/JSON/);
  });
  it('CLAUDE.md 맨 위 작업 규칙에 편집 도구 줄이 굵게 있다', () => {
    const head = fs.readFileSync(path.join(process.cwd(), 'CLAUDE.md'), 'utf8').slice(0, 600);
    expect(head).toMatch(/\*\*파일은 편집 도구로만 고친다\. sed·awk·node·Python·PowerShell 치환 금지\(package\.json 포함\)\.\*\*/);
  });
});

describe('P38 A-2 verify 시간 표', () => {
  it('9단계(P42 build:mcp --check 더함) 모두 이름이 있고, 표에 단계마다 한 줄 + 합계', () => {
    expect(VERIFY_STEPS.map((s) => s.name)).toEqual([
      // P63-0 §6 MCP 묶음 확인이 맨 앞
      'build:mcp --check',
      'build:server --check', // A08-2
      'check:eol',
      'lint',
      'test',
      'build',
      'check:dist --strict',
      'check:secrets',
      'review:expected --check',
      'future:check',
      // P53 4-3 목적별 규칙 틀 검사
      'check:persona-rules',
      // P57 2-2 조감도·평면도 기록 검사
      'check:media',
      // P58 3-4 공시지가 자료 검사
      'check:land-price',
      // P60 계획 모형 검사
      'check:massing',
      // A03 단지 마스터·사실 묶음
      'check:complexes',
      // A04 리스트업 프리셋 기대 결과(15단계 — 합계 0.5+…+14.5 = 112.5)
      'review:listup --check',
      // DS14-C 추정가 되돌려 맞추기(D639)
      'build:estimates-recent --check',
      'copy:plain',
      'copy:budget',
      'copy:sentence',
    ]);
    const rows = VERIFY_STEPS.map((s, i) => ({ name: s.name, sec: i + 0.5, ok: true }));
    const t = timingTable(rows);
    for (const s of VERIFY_STEPS) expect(t).toContain(`| ${s.name} |`);
    // A08-2 build:server --check를 더해 16단계, DS2 copy:plain·copy:budget을 더해 18단계, DS5-1 copy:sentence를 더해 19단계, DS14-C build:estimates-recent --check를 더해 20단계 — 합계 0.5+…+19.5 = 200.0
    expect(t).toMatch(/\| 합계 \| 200\.0 \|/);
  });
  it('실패한 회차도 실패 단계까지 표를 찍는다(실패 표시)', () => {
    const t = timingTable([
      { name: 'check:eol', sec: 1, ok: true },
      { name: 'lint', sec: 2, ok: false },
    ]);
    expect(t).toMatch(/\| lint \| 2\.0 \| 실패 \|/);
    const src = fs.readFileSync(path.join(process.cwd(), 'scripts', 'verify.ts'), 'utf8');
    // P40 A-1: 표 앞에 기기 부하 한 줄(${load})이 붙는다
    expect(src).toMatch(/if \(!ok\) \{\s*console\.log\(`\\n(\$\{load\}\\n)?\$\{timingTable\(rows\)\}`\)/);
  });
});
