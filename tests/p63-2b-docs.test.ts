// P63-2b §5·§6 — 공개 진행서·브이월드 키 기록·영현 할 일의 운영키 줄(선택, 신청 수에 안 셈)
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { myTodoRows, remainingSummary, type TodoInput } from '../scripts/review/myTodo';

const root = path.resolve(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

describe('P63-2b 공개 진행서', () => {
  const md = read('docs/review/RELEASE_RUNBOOK.md');
  it('여섯 가지 단계(관문 0 · check:release · 막는 CSP · 공개 표시 · 1시간 점검 · 되돌리기)와 명령·기대 결과', () => {
    for (const s of ['check:release -- --preview', 'npm run check:release', 'Content-Security-Policy', 'release-YYYY-MM-DD', 'POST_RELEASE_CHECK.md', '되돌리기 조건', '되돌리는 절차', 'basemap:check', 'mcp:check-remote'])
      expect(md).toContain(s);
    expect(md.match(/\*\*영현이 직접\*\*/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
  });
  it('Claude가 돌리지 않는 명령(rollback·--prod)은 영현 몫으로만 적힘', () => {
    expect(md).toContain('Claude는 이 명령을 돌리지 않는다');
    expect(md).not.toMatch(/vercel[^\n]*--prod/);
  });
});

describe('P63-2b 브이월드 키 기록', () => {
  it('H-07 확인표·공개 뒤 점검에 개발키·만료 2027-05-17, 30일 전 2027-04-17', () => {
    const h07 = read('docs/review/gates/H-07.md');
    for (const s of ['개발키', '2026-11-17', '2027-05-17', '0/3', '무제한', 'https://propedia-prototype-mcp.vercel.app']) expect(h07).toContain(s);
    const post = read('docs/review/POST_RELEASE_CHECK.md');
    expect(post).toContain('2027-05-17');
    expect(post).toContain('2027-04-17');
  });
  it('운영키 줄은 공개 뒤(P63-2d 영현 결정 "공개 뒤 신청")이고 "공개까지 남은 것"의 신청 수에 세지 않는다', () => {
    const base: TodoInput = { previewGates: [], gateTimes: new Map(), humanOpen: new Set(), projects: [], massing: [], landPrice: null, pendingExceptions: [] };
    const rows = myTodoRows(base);
    const row = rows.find((r) => r.key === 'vworld-prod-key')!;
    expect(row.group).toBe('after');
    expect(row.why).toContain('2027-04-17');
    expect(row.task).toContain('신청');
    expect(remainingSummary(rows).join('\n')).toContain('신청 0개');
    expect(read('docs/review/YOUNGHYUN_TODO.md')).toContain('브이월드 운영키 신청(결정: 공개 뒤 신청');
  });
  it('P63-AUTO: 미리보기 CSP 시험 전이면 Vercel 로그인 줄(다음 단계)과 요약 "그 밖" 줄, 통과하면 없음, 입력이 없으면 없음', () => {
    const base: TodoInput = { previewGates: [], gateTimes: new Map(), humanOpen: new Set(), projects: [], massing: [], landPrice: null, pendingExceptions: [] };
    const off = myTodoRows({ ...base, cspPreviewPassed: false });
    expect(off.find((r) => r.key === 'vercel-login')?.group).toBe('next');
    expect(remainingSummary(off).join('\n')).toContain('Vercel CLI 로그인');
    expect(myTodoRows({ ...base, cspPreviewPassed: true }).some((r) => r.key === 'vercel-login')).toBe(false);
    expect(myTodoRows(base).some((r) => r.key === 'vercel-login')).toBe(false);
    // P63-2d D263: 보고 전용으로 공개 — 저장소 할 일 묶음에는 두 줄 모두 없음, 입력에 넣으면 줄도 없음
    expect(read('docs/review/YOUNGHYUN_TODO.md')).not.toMatch(/Vercel CLI 로그인|막는 CSP 미리보기 시험 방법/);
    expect(myTodoRows({ ...base, cspPreviewPassed: false, cspPreviewBlocked: true, cspReportOnlyRelease: true }).some((r) => r.key === 'csp-preview-protection' || r.key === 'vercel-login')).toBe(false);
  });
  it('P63-2c: 로그인은 됐지만 미리보기가 보호로 열리지 않으면 로그인 줄 대신 시험 방법 결정 줄(결정 수에 셈)', () => {
    const base: TodoInput = { previewGates: [], gateTimes: new Map(), humanOpen: new Set(), projects: [], massing: [], landPrice: null, pendingExceptions: [] };
    const rows = myTodoRows({ ...base, cspPreviewPassed: false, cspPreviewBlocked: true });
    expect(rows.some((r) => r.key === 'vercel-login')).toBe(false);
    const r = rows.find((x) => x.key === 'csp-preview-protection')!;
    expect(r.group).toBe('next');
    expect(r.task.startsWith('결정 필요')).toBe(true);
    expect(remainingSummary(rows).join('\n')).toContain('결정 1개');
    expect(remainingSummary(rows).join('\n')).not.toContain('그 밖');
  });
});
