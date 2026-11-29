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
    for (const id of ['H-07', 'H-61', 'H-60', 'H-59', 'H-57', 'H-12', 'H-53', 'H-52']) expect(rows.map((r) => r.key)).toContain(id);
    // P61-2: 도곡개포한신은 구역 도형·모형이 생겨 줄이 빠짐 · 은마 고해상도 배치도는 구할 수 없다는 답(D241)이라 줄 없음 · 도곡 계획 단계 확인 줄
    expect(text).not.toMatch(/도곡개포한신.*구역 도형과 배치도/);
    expect(text).toMatch(/한양7차.*배치도/);
    expect(text).not.toMatch(/daechi-eunma 고해상도 배치도/);
    expect(text).toMatch(/dogok-gaepo-hanshin 배치도의 계획 단계 확인/);
    expect(text).toMatch(/일찍 끝나는 23곳/);
    expect(text).toMatch(/위치·대표 필지가 없는 2곳/);
    expect(text).toMatch(/공시지가 원본 zip .*삭제\(H-60 확인 뒤\)/);
  });
  it('순서: 미리보기를 막는 것 → 다음 단계(P61-2) → 나머지, 보류 불가 관문이 먼저', () => {
    const g = rows.map((r) => r.group);
    expect(g).toEqual([...g].sort((a, b) => ['preview', 'next', 'rest'].indexOf(a) - ['preview', 'next', 'rest'].indexOf(b)));
    // P63-1 §8-4: 면책 문구 승인이 없으면 미리보기 맨 앞(그다음 보류 불가 관문)
    const pv = rows.filter((r) => r.group === 'preview' && r.key !== 'disclaimer').map((r) => r.key);
    expect(pv.slice(0, 2)).toEqual(['H-07', 'H-12']);
    const first = rows[0]!.key;
    expect(first === 'disclaimer' || first === 'H-07').toBe(true);
    // P63-AUTO §3 조건 5: 막는 CSP 미리보기 시험 전이면 Vercel 로그인 줄도 다음 단계에
    // P63-2c: 로그인은 됐지만 미리보기가 보호로 열리지 않았으면 시험 방법 결정 줄
    const csp = fs.readFileSync(path.join(process.cwd(), 'docs', 'review', 'CSP_ENFORCE.md'), 'utf8');
    const cspPassed = csp.includes('미리보기 시험 통과(');
    const cspRow = csp.includes('미리보기를 열 수 없어 끝냄') ? 'csp-preview-protection' : 'vercel-login';
    expect(rows.filter((r) => r.group === 'next').map((r) => r.key).sort()).toEqual(['site-plan:apgujeong-6-1-hanyang7', ...(cspPassed ? [] : [cspRow])].sort());
  });
  it('표 열 6개, 번호는 1부터 이어짐', () => {
    const md = myTodoMarkdown(rows);
    expect(md).toContain('| 순서 | 할 일 | 왜 필요한지(막는 관문) | 어디서 | 끝나면 할 것 | 걸리는 시간 |');
    const nums = [...md.matchAll(/^\| (\d+) \|/gm)].map((m) => Number(m[1]));
    expect(nums).toEqual(nums.map((_, i) => i + 1));
  });
  it('커밋된 YOUNGHYUN_TODO.md = 지금 입력으로 만든 글', () => {
    expect(fs.readFileSync(path.join(ROOT, 'docs', 'review', 'YOUNGHYUN_TODO.md'), 'utf8')).toBe(myTodoMarkdown(rows));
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
    // P63-2b §6 브이월드 운영키 줄(선택)은 입력과 상관없이 늘 맨 끝 '나머지'에 있다
    expect(r.map((x) => x.key)).toEqual(['wording:어떤 글', 'vworld-prod-key']);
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
    expect(r.map((x) => x.key)).toEqual(['source:a', 'plan-stage:x-proj', 'label:x-proj', 'vworld-prod-key']);
  });
  it('GATES.md 시간 읽기·HUMAN_TODO 열린 번호 읽기', () => {
    expect(parseGateTimes('| H-07 a | b | c | d | 30분 |\n## H-61 x\n- 걸리는 시간: 약 35분').get('H-61')).toBe('약 35분');
    expect([...parseHumanOpen('- [ ] **H-59 a\n- [x] **H-03 b')]).toEqual(['H-59']);
  });
});
