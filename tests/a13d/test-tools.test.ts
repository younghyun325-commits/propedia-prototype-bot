/** A13d-3 화면 기록기(상한·세션 id·값 없음)·결과 내보내기(익명·id 없음)·초대 코드 명령(해시만). 네트워크 없음. */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { underMinuteCap } from '../../src/features/testEvents/recorder';
import { buildTestReport, screenOf, summarizeSession, TASKS, type EventRow } from '../../scripts/test-report';
import { countFrom, makeInvites } from '../../scripts/tester-invite';
import { INVITE_EXPIRES_AT, inviteHash } from '../../src/shared/invite';

describe('화면 기록기', () => {
  it('1분 30개 상한(지난 것은 빠짐)', () => {
    const t: number[] = [];
    for (let i = 0; i < 30; i++) expect(underMinuteCap(t, 1000 + i)).toBe(true);
    expect(underMinuteCap(t, 2000)).toBe(false);
    expect(underMinuteCap(t, 61_001)).toBe(true);
  });
  it('보내는 본문은 세션 id·이벤트·경로(쿼리 없음) 세 칸뿐', () => {
    const src = fs.readFileSync('src/features/testEvents/recorder.ts', 'utf8');
    expect(src).toMatch(/\{ session_id: sessionId\(\), event, route: route\.split\(\/\[\?#\]\/\)\[0\] \}/);
  });
  it('부르는 조각(lib/testEvents)은 로그인 흔적이 없으면 기록기를 안 받음·화면 파일은 이 조각을 정적 import하지 않음(`/` 미리 받기 목록 그대로)', () => {
    const src = fs.readFileSync('src/lib/testEvents.ts', 'utf8');
    expect(src).toContain('!hasLoginTrace()');
    expect(src).toContain("import('../features/testEvents/recorder')");
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
    const statics = walk('src').filter((f) => /\.tsx?$/.test(f) && /^import\s+\{[^}]*\}\s+from\s+'[./]*lib\/testEvents'/m.test(fs.readFileSync(f, 'utf8')));
    expect(statics).toEqual([]);
  });
  it('화면 코드에서 부르는 이벤트 이름은 모두 허용 목록 안', () => {
    const files = ['src/app/intake/QuestionsPage.tsx', 'src/app/listup/ListPage.tsx', 'src/app/listup/useCheckCart.ts', 'src/app/complex/CartBar.tsx', 'src/app/complex/ComplexPage.tsx', 'src/app/check/CheckNewPage.tsx', 'src/features/auth/PaySection.tsx', 'src/features/pay/PayPage.tsx', 'src/features/pay/PayResultPage.tsx', 'src/features/report/MeReportPage.tsx', 'src/features/feedback/FeedbackButton.tsx'];
    const used = new Set<string>();
    for (const f of files) for (const m of fs.readFileSync(f, 'utf8').matchAll(/testEvent\('([a-z_0-9]+)'\)/g)) used.add(m[1]!);
    expect([...used].sort()).toEqual(['cart_add', 'cart_remove', 'check_submit', 'complex_open', 'feedback_open', 'feedback_sent', 'list_open', 'list_tab', 'pay_done', 'pay_open', 'report_open', 'start_done', 'start_open']);
    expect(fs.readFileSync('src/app/check/CheckNewPage.tsx', 'utf8')).toContain('testEvent(`check_step_${step}`');
  });
});

describe('test:report', () => {
  const at = (m: number) => new Date(Date.UTC(2026, 11, 23, 5, m)).toISOString();
  const S1: EventRow[] = [
    { session_id: 'sess-aaaa-1', event: 'start_open', route: '/start', at: at(0) },
    { session_id: 'sess-aaaa-1', event: 'start_done', route: '/start', at: at(4) },
    { session_id: 'sess-aaaa-1', event: 'list_open', route: '/list', at: at(5) },
    { session_id: 'sess-aaaa-1', event: 'complex_open', route: '/complex/kapt-A13583507', at: at(6) },
    { session_id: 'sess-aaaa-1', event: 'check_step_1', route: '/check/new', at: at(16) },
  ];
  const S2: EventRow[] = [
    { session_id: 'sess-bbbb-2', event: 'report_open', route: '/me/requests/abc/report', at: at(30) },
    { session_id: 'sess-bbbb-2', event: 'list_open', route: '/list', at: at(20) },
  ];
  it('경로 묶음(단지·요청 id 지움)', () => {
    expect(screenOf('/complex/kapt-A1')).toBe('/complex/:id');
    expect(screenOf('/me/requests/abc/report')).toBe('/me/requests/:id/report');
    expect(screenOf('/pay/success')).toBe('/pay/success');
    expect(screenOf('/pay/rv-req')).toBe('/pay/:id');
  });
  it('세션 요약: 도달·걸린 시간·가장 오래 머문 화면·그만둔 단계', () => {
    const s = summarizeSession('T1', S1);
    expect(s.reached).toEqual([true, true, true, false, false]);
    expect(s.minutes).toBe(16);
    expect(s.longest).toEqual({ screen: '/complex/:id', minutes: 10 });
    expect(s.quitAt).toBe('check_step_1');
    expect(summarizeSession('T2', S2).quitAt).toBeNull();
    expect(TASKS).toHaveLength(5);
  });
  it('보고서: 익명 번호(처음 기록 순)·세션 id·사용자 id·이메일 없음, 의견 본문 그대로', () => {
    const md = buildTestReport([...S2, ...S1], [{ kind: 'confusing', route: '/list?x=1', body: '정렬이 헷갈려요 [가림]', created_at: at(10) }], '2026-12-31 00:00 UTC');
    expect(md).toContain('| T1 | ✓ | ✓ | ✓ | — | — | — | 16 |');
    expect(md).toContain('| T2 | — | ✓ | — | — | ✓ |');
    expect(md).not.toMatch(/sess-aaaa|sess-bbbb|kapt-A13583507|@/);
    expect(md).toContain('정렬이 헷갈려요 [가림]');
    expect(md).toContain('| 헷갈림 | 1 |');
  });
  it('생성 파일은 git 무시', () => {
    expect(fs.readFileSync('.gitignore', 'utf8')).toContain('docs/pivot/TEAM_TEST_RESULT.md');
  });
});

describe('tester:invite', () => {
  it('--count 1~20(기본 5)', () => {
    expect(countFrom([])).toBe(5);
    expect(countFrom(['--count', '3'])).toBe(3);
    expect(countFrom(['--count', '21'])).toBeNull();
    expect(countFrom(['--count', 'x'])).toBeNull();
  });
  it('저장할 행은 해시·만료만(원문 없음), 같은 코드는 다시 뽑음', async () => {
    const seq = ['ABCDEFGHJK', 'ABCDEFGHJK', 'MNPQRSTUVW'];
    const { codes, rows } = await makeInvites(2, () => seq.shift()!);
    expect(codes).toEqual(['ABCDE-FGHJK', 'MNPQR-STUVW']);
    expect(rows).toEqual([
      { code_hash: await inviteHash('ABCDEFGHJK'), expires_at: INVITE_EXPIRES_AT },
      { code_hash: await inviteHash('MNPQRSTUVW'), expires_at: INVITE_EXPIRES_AT },
    ]);
    expect(JSON.stringify(rows)).not.toMatch(/ABCDE|MNPQR/);
  });
});
