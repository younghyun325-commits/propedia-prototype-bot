/**
 * P61-1 §4 D235 `npm run list:my-todo` → docs/review/YOUNGHYUN_TODO.md: 지금 자료로 꼭 들어가야 할 항목이 모두 있고,
 * 순서가 미리보기 막음 → 다음 단계 → 나머지이며, 커밋된 파일이 지금 입력으로 만든 글과 같다(네트워크 없음 — 파일만 읽음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { myTodoMarkdown, myTodoRows, parseGateTimes, parseHumanOpen, readTodoInput, type TodoInput } from '../scripts/review/myTodo';

const ROOT = path.resolve(__dirname, '..');
const rows = myTodoRows(readTodoInput(ROOT));
const text = rows.map((r) => `${r.key} ${r.task}`).join('\n');

describe('P61-1 영현 할 일 묶음', () => {
  it('지시 §4 목록이 모두 들어 있다', () => {
    // P63-2d D264: 막던 관문 7개는 영현 일괄 승인으로 닫혀 줄이 빠지고, H-59(출처 모으기)만 남는다
    for (const id of ['H-07', 'H-61', 'H-60', 'H-57', 'H-12', 'H-53', 'H-52', 'H-06']) expect(rows.map((r) => r.key)).not.toContain(id);
    expect(rows.map((r) => r.key)).toContain('H-59');
    expect(rows.map((r) => r.key)).toEqual(expect.arrayContaining(['vercel-delete', 'vworld-prod-key', 'bulk-recheck']));
    // P61-2: 도곡개포한신은 구역 도형·모형이 생겨 줄이 빠짐 · 은마 고해상도 배치도는 구할 수 없다는 답(D241)이라 줄 없음 · 도곡 계획 단계 확인 줄
    expect(text).not.toMatch(/도곡개포한신.*구역 도형과 배치도/);
    expect(text).toMatch(/한양7차.*배치도/);
    expect(text).not.toMatch(/daechi-eunma 고해상도 배치도/);
    expect(text).toMatch(/dogok-gaepo-hanshin 배치도의 계획 단계 확인/);
    expect(text).toMatch(/일찍 끝나는 23곳/);
    expect(text).toMatch(/위치·대표 필지가 없는 2곳/);
    expect(text).toMatch(/공시지가 원본 zip .*삭제\(H-60 확인 뒤\)/);
  });
  it('순서: 미리보기를 막는 것 → 다음 단계(P61-2) → 공개 뒤 → 나머지', () => {
    const ORDER = ['preview', 'next', 'after', 'rest'];
    const g = rows.map((r) => r.group);
    expect(g).toEqual([...g].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)));
    // P63-2d: 미리보기를 막는 줄 0(관문 7개 일괄 승인, 면책 문구 승인됨)
    // A01(D267)·A02·A03: 새 제품 관문 H-62~H-65만 미리보기를 막는다
    expect(rows.filter((r) => r.group === 'preview').map((r) => r.key)).toEqual(['H-62', 'H-63', 'H-66', 'H-67', 'H-68', 'H-69', 'H-70', 'H-71']);
    // P63-2d D263: CSP_ENFORCE.md "보고 전용으로 공개" → 막는 CSP 미리보기 시험 줄(로그인·시험 방법) 없음
    const csp = fs.readFileSync(path.join(process.cwd(), 'docs', 'review', 'CSP_ENFORCE.md'), 'utf8');
    expect(csp).toContain('보고 전용으로 공개');
    expect(rows.filter((r) => r.group === 'next').map((r) => r.key)).toEqual(['site-plan:apgujeong-6-1-hanyang7']);
    expect(rows.filter((r) => r.group === 'after').map((r) => r.key)).toEqual(['vercel-delete', 'vworld-prod-key', 'bulk-recheck']);
  });
  it('표 열 6개, 번호는 1부터 이어짐', () => {
    const md = myTodoMarkdown(rows, readTodoInput(ROOT).released);
    expect(md).toContain('| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |');
    const nums = [...md.matchAll(/^\| (\d+) \|/gm)].map((m) => Number(m[1]));
    expect(nums).toEqual(nums.map((_, i) => i + 1));
  });
  it('커밋된 YOUNGHYUN_TODO.md = 지금 입력으로 만든 글', () => {
    expect(fs.readFileSync(path.join(ROOT, 'docs', 'review', 'YOUNGHYUN_TODO.md'), 'utf8')).toBe(myTodoMarkdown(rows, readTodoInput(ROOT).released));
  });
  it('입력 따라: 모형 기록이 생기면 그 사업 줄이 빠지고, 승인 빠진 금지어 예외는 들어간다', () => {
    const inp: TodoInput = {
      previewGates: [],
      gateTimes: new Map(),
      humanOpen: new Set(),
      projects: [{ id: 'dogok-gaepo-hanshin', name: '도곡', onMap: true, massing: true }],
      massing: [],
      landPrice: null,
      pendingExceptions: ['어떤 글'],
    };
    const r = myTodoRows(inp);
    // P63-2d: 공개 뒤 줄 3개(옛 Vercel 삭제·운영키·일괄 승인 대조)는 입력과 상관없이 늘 '공개 뒤' 묶음(나머지 앞)
    expect(r.map((x) => x.key)).toEqual(['vercel-delete', 'vworld-prod-key', 'bulk-recheck', 'wording:어떤 글']);
  });
  it('P61-2: 계획 단계 unknown이면 확인 줄, D241 사업은 동 번호 줄 없음, 받지 못한 원문은 줄', () => {
    const base: TodoInput = { previewGates: [], gateTimes: new Map(), humanOpen: new Set(), projects: [], massing: [], landPrice: null, pendingExceptions: [] };
    const r = myTodoRows({
      ...base,
      massing: [
        { project: 'daechi-eunma', unlabeledTowers: 29, noticeNoUrl: [], planStage: 'notice' },
        { project: 'x-proj', unlabeledTowers: 2, noticeNoUrl: [], planStage: 'unknown' },
      ],
      missingSources: [{ key: 'source:a', task: 'A 원문', url: 'https://example.invalid/a', file: 'data-src/manual/massing/_sources/x/a.pdf' }],
    });
    expect(r.map((x) => x.key)).toEqual(['vercel-delete', 'vworld-prod-key', 'bulk-recheck', 'source:a', 'plan-stage:x-proj', 'label:x-proj']);
  });
  it('GATES.md 시간 읽기·HUMAN_TODO 열린 번호 읽기', () => {
    expect(parseGateTimes('| H-07 a | b | c | d | 30분 |\n## H-61 x\n- 걸리는 시간: 약 35분').get('H-61')).toBe('약 35분');
    expect([...parseHumanOpen('- [ ] **H-59 a\n- [x] **H-03 b')]).toEqual(['H-59']);
  });
});
