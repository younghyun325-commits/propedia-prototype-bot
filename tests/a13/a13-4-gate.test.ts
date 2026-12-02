/** A13-4 report:gate-p0 순수 함수(명령을 돌리지 않음) + 생성 파일 모양. */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gateMarkdown, parseDbVerify, parseHealth } from '../../scripts/review/gateP0';

describe('db:verify 출력 읽기', () => {
  it('표 없음 → 둘 다 대기', () => {
    const p = parseDbVerify('db:verify 대기: 표가 아직 없어요', 2);
    expect(p.tables.verdict).toBe('wait');
    expect(p.people.verdict).toBe('wait');
  });
  it('feedback만 없음 → 대기, 수동 확인은 통과로(메모)', () => {
    const out = ['대기 1 표 11개 (없음 feedback — …)', '통과 6 테스터·운영자 1명 이상(테스터 2 · 운영자 1)', '수동 확인 필요 5 모든 표 RLS 켬 (…)', 'db:verify 통과(대기 1개 · 수동 확인 필요 1개)'].join('\n');
    expect(parseDbVerify(out, 0)).toEqual({ tables: { verdict: 'wait', note: '0003·0004 표(feedback·test_events·invites) 중 없는 것 있음 — SQL Editor에서 all.sql 다시 Run' }, people: { verdict: 'pass', note: '테스터 2 · 운영자 1' } });
    expect(parseDbVerify('통과 1 표 11개\n수동 확인 필요 5 모든 표 RLS 켬\n대기 6 테스터·운영자 1명 이상(테스터 0 · 운영자 0)', 0)).toMatchObject({ tables: { verdict: 'pass' }, people: { verdict: 'wait' } });
  });
  it('실패 종료 코드 → 실패', () => expect(parseDbVerify('실패 3 공개 키 check_requests 쓰기 → 거부', 1).tables.verdict).toBe('fail'));
});

describe('/api/health 읽기', () => {
  it('serverEnabled true + provider fake|toss → 통과, 그 밖 실패', () => {
    expect(parseHealth({ ok: true, serverEnabled: true, provider: 'fake', bundleVersion: 'x' }).verdict).toBe('pass');
    expect(parseHealth({ ok: true, serverEnabled: false, provider: 'fake' }).verdict).toBe('fail');
    expect(parseHealth({ ok: true, serverEnabled: true, provider: 'blocked' }).verdict).toBe('fail');
    expect(parseHealth(null).verdict).toBe('fail');
  });
});

describe('표', () => {
  it('판정 기호·근거 명령·합계 줄', () => {
    const md = gateMarkdown([
      { n: 1, item: 'a', verdict: 'pass', how: 'x', note: '' },
      { n: 2, item: 'b', verdict: 'wait', how: 'y', note: 'z' },
    ]);
    expect(md).toContain('| 1 | a | ✅ | `x` |  |');
    expect(md).toContain('| 2 | b | 대기 | `y` | z |');
    expect(md).toContain('통과 1 · 실패 0 · 대기 1 (전체 2)');
  });
  it('커밋된 GATE_A13.md는 13항목·값(이메일·키) 없음', () => {
    const t = fs.readFileSync('docs/pivot/GATE_A13.md', 'utf8');
    expect(t.match(/^\| \d+ \|/gm)).toHaveLength(13);
    expect(t).not.toMatch(/@[a-z0-9-]+\.[a-z]|test_g?ck_|sb_secret|eyJ/);
  });
});
