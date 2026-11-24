/**
 * P45 A(D105): review:screens 실패 = 단계 예외 + 보고서 안 검사 실패. 끝 요약 한 줄과 종료 코드.
 * P43 보고의 "실패 0"은 TERM_P29.md 결과 칸 "설명 창을 열지 못함" 2건을 세지 않아 틀렸다 — 그 글을 고정해 본다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CheckTally, FAIL_COLUMNS, FAIL_TEXT, finalSummary, failureLines, scanReport, writtenReports } from '../scripts/review/failMarkers';

const P43_TERM = [
  '# P29 쉬운 설명 창 검사',
  '',
  '| 화면 | 폭 | 배율 | 패널 | 연 용어 | 창 위치(왼·위~오른·아래) | 결과 |',
  '| --- | ---: | ---: | --- | --- | --- | --- |',
  '| S01 | 1440 | 1 | default | cash | 364,495~716,678 | 화면 안 |',
  '| S13 | 1440 | 1 | default | - | - | 설명 창을 열지 못함 |',
  '| S13 | 1280 | 1.25 | narrow | - | - | 설명 창을 열지 못함 |',
  '',
].join('\n');

const PASS_AREA = [
  '| 상태 | 폭 | 글자 | 가로 넘침 | 문제 |',
  '|---|---:|---:|---|---|',
  '| 은마 접힘 | 900 | 1 | 없음 | - |',
  '| 은마 펼침 | 900 | 1 | 없음 | - |',
].join('\n');

describe('P45 A 보고서 글 검사', () => {
  it('P43 TERM_P29 "설명 창을 열지 못함" 2건을 실패로 센다', () => {
    const s = scanReport(P43_TERM);
    expect(s.failed).toBe(2);
    expect(s.lines.map((l) => l.line)).toEqual([6, 7]);
  });

  it('통과 보고서는 0', () => {
    expect(scanReport(PASS_AREA).failed).toBe(0);
  });

  it('결과 칸 값이 통과 값이 아니면 실패, 칸 안 "|" 글은 오른쪽부터 맞춘다', () => {
    const md = [
      '| 캡처 | 무엇 | 가로 넘침 | 문제 요소 | 문제 |',
      '|---|---|---|---|---|',
      '| a.png | 오른쪽 위 [2D | 3D] 버튼 | 없음 | – | 없음 |',
      '| b.png | 보기 시점 버튼 없음(설명 칸) | 없음 | – | 없음 |',
      '| c.png | 그림 | 예 | – | 가로 넘침(div) |',
    ].join('\n');
    const s = scanReport(md);
    expect(s.failed).toBe(1);
    expect(s.lines[0]!.text).toContain('c.png');
  });

  it('문구 목록의 글이 결과 칸에 있으면 실패', () => {
    for (const t of FAIL_TEXT) {
      const md = ['| 화면 | 메모 |', '|---|---|', `| S13 | ${t} |`].join('\n');
      expect(scanReport(md).failed, t).toBe(1);
    }
  });

  it('요약 줄 "검사 n건 · 문제 m건"의 m도 센다', () => {
    expect(scanReport('검사 9건 · 문제 3건\n').failed).toBe(3);
    expect(scanReport('검사 9건 · 문제 0건\n').failed).toBe(0);
  });

  it('통과 값 목록에 "없음"·"-"가 있다', () => {
    expect(FAIL_COLUMNS['문제']).toContain('-');
    expect(FAIL_COLUMNS['가로 넘침']).toContain('없음');
  });

  it('지금 저장소의 보고서(review:screens가 쓰는 것)는 모두 0', () => {
    const dir = path.join(process.cwd(), 'docs', 'review');
    for (const f of writtenReports(dir, 'all', 0)) {
      if (path.basename(f) === 'GOSI_P45.md' && !fs.existsSync(f)) continue;
      expect(scanReport(fs.readFileSync(f, 'utf8')).failed, f).toBe(0);
    }
  });
});

describe('P45 A 세기·종료 코드', () => {
  it('단계 예외 0 · 보고서 실패 1이면 종료 코드 1', () => {
    const t = new CheckTally();
    t.add('AREA_P44.md', 60, 0);
    t.reconcile('docs/review/TERM_P29.md', P43_TERM.replace(/\| S13 \| 1280[^\n]*\n/, ''));
    expect(t.failed).toBe(1);
    const sum = finalSummary(438, 0, t.failed, 1_483_200);
    expect(sum.exitCode).toBe(1);
    expect(sum.line).toBe('단계 438 · 단계 예외 0 · 검사 실패 1 · 시간 1483.2초');
    expect(failureLines(t).join('\n')).toContain('TERM_P29.md:6');
  });

  it('절이 넘긴 실패 수가 글보다 많으면 그 수를 쓴다(글 검사는 줄이지 않음)', () => {
    const t = new CheckTally();
    t.add('TERM_P29.md', 6, 3);
    t.reconcile('TERM_P29.md', P43_TERM);
    expect(t.failed).toBe(3);
  });

  it('모두 0이면 종료 코드 0', () => {
    const t = new CheckTally();
    t.add('AREA_P44.md', 60, 0);
    t.reconcile('AREA_P44.md', PASS_AREA);
    expect(finalSummary(10, 0, t.failed, 1000)).toEqual({ line: '단계 10 · 단계 예외 0 · 검사 실패 0 · 시간 1.0초', exitCode: 0 });
  });

  it('단계 예외만 있어도 종료 코드 1', () => {
    expect(finalSummary(10, 1, 0, 1000).exitCode).toBe(1);
  });

  it('REVIEW_ONLY면 자기 보고서 중 이번에 쓴 것만 다시 읽는다', () => {
    const dir = '/r';
    const fresh = new Set([path.join(dir, 'GOSI_P45.md'), path.join(dir, 'TERM_P29.md'), path.join(dir, 'AREA_P44.md')]);
    const mtime = (f: string) => (fresh.has(f) ? 200 : 50);
    expect(writtenReports(dir, 'p45', 100, mtime).map((f) => path.basename(f))).toEqual(['GOSI_P45.md']);
    expect(writtenReports(dir, 'p29', 100, mtime).map((f) => path.basename(f))).toEqual(['TERM_P29.md']);
    const all = writtenReports(dir, 'all', 100, mtime).map((f) => path.basename(f));
    expect(all.sort()).toEqual(['AREA_P44.md', 'GOSI_P45.md', 'TERM_P29.md']);
  });
});
