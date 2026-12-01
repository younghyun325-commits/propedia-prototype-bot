/**
 * P63-2d 영현 일괄 승인 반영(D264) · 도곡 카드 문구(D265) · H-06 문구(D266) · 할 일 묶음 '공개 뒤'·공개 기록.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BULK_APPROVAL_MARK, bulkApprovedGates, gatePasses, previewConditions, readGates } from '../scripts/check-release';
import { DECIDED_P63_2D, VERCEL_DELETE_PROJECTS, myTodoMarkdown, myTodoRows, releaseRecordIn, remainingSummary, type TodoInput } from '../scripts/review/myTodo';
import { preNoticeText } from '../src/features/map/future/preNotice';
import { MASSING_COPY } from '../src/features/map/future/model';
import { REF_LAYERS_OFF_NOTE, REF_LAYERS_OFF_SHORT } from '../src/features/map/api/map';
import { forbiddenIn } from '../src/lib/wording';
import type { MassingFile } from '../src/data/massing';

const ROOT = path.resolve(__dirname, '..');
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const BULK = ['H-07', 'H-12', 'H-52', 'H-53', 'H-57', 'H-60', 'H-61'];

describe('P63-2d D264 일괄 승인', () => {
  const gates = readGates();
  it('관문 7개 confirmed(2026-11-30 · 영현), note에 일괄 승인 문구, 미리보기에서 막는 관문 0', () => {
    for (const id of BULK) {
      const g = gates.find((x) => x.id === id)!;
      expect(g, id).toMatchObject({ status: 'confirmed', confirmed_on: '2026-11-30', confirmed_by: '영현' });
      expect(g.note, id).toContain('영현 일괄 승인(프로토타입) — 원문 대조·전문가 검토 생략. P63-2d 대화 지시');
    }
    const met = previewConditions(ROOT).met;
    // A01(D267): 일괄 승인 밖의 새 제품 관문 H-62·H-63만 열려 미리보기를 막는다(이 저장소는 H-63 전 배포하지 않음)
    expect(gates.filter((g) => !gatePasses(g, 'preview', met)).map((g) => g.id)).toEqual(['H-62', 'H-63', 'H-66', 'H-67', 'H-68', 'H-69', 'H-70', 'H-71']);
  });
  it('일괄 승인 수 = note에 "일괄 승인"이 든 confirmed 관문(H-06 결정은 세지 않음), open이면 세지 않음', () => {
    expect(BULK_APPROVAL_MARK).toBe('일괄 승인');
    expect(bulkApprovedGates(gates).map((g) => g.id)).toEqual(BULK);
    expect(gates.find((g) => g.id === 'H-06')).toMatchObject({ status: 'confirmed' });
    const g0 = gates.find((g) => g.id === 'H-07')!;
    expect(bulkApprovedGates([{ ...g0, status: 'open', confirmed_on: null, confirmed_by: null }])).toEqual([]);
  });
  it('waived_preview 8개·조건부 H-55·H-56은 지시 범위 밖이라 그대로', () => {
    expect(gates.filter((g) => g.status === 'waived_preview').map((g) => g.id)).toEqual(['H-01', 'H-02', 'H-04', 'H-05', 'H-09', 'H-10', 'H-14', 'H-51']);
    for (const id of ['H-55', 'H-56']) expect(gates.find((g) => g.id === id)!.status).toBe('open');
  });
});

describe('P63-2d D265 도곡 계획 모형 카드 문구', () => {
  const dogok = JSON.parse(read('public', 'data', 'massing', 'dogok-gaepo-hanshin.json')) as MassingFile;
  const eunma = JSON.parse(read('public', 'data', 'massing', 'daechi-eunma.json')) as MassingFile;
  it('도곡: 모형 최고층 < 고시 최고층 → 고시 숫자(기록에서) 문장, 200자 안·금지어 없음', () => {
    const t = preNoticeText(dogok);
    expect(t).toBe('고시(49층·170 m·792세대)보다 낮은 이전 안 기준 모형이에요.');
    expect(t.length).toBeLessThanOrEqual(200);
    expect(forbiddenIn(t)).toEqual([]);
    // 숫자는 기록 값 그대로
    expect(read('data-src', 'manual', 'massing', 'dogok-gaepo-hanshin.yaml')).toMatch(/max_floors: 49[\s\S]*max_height_m: 170[\s\S]*households: 792/);
  });
  it('은마: 모형 최고층 = 고시 49층 → 지금 문장 그대로', () => {
    expect(preNoticeText(eunma)).toBe(MASSING_COPY.preNotice);
  });
  it('없는 칸은 빼고, 고시 최고층이 없으면 지금 문장', () => {
    const base = { ...dogok, notice: { ...dogok.notice, households: null } };
    expect(preNoticeText(base)).toBe('고시(49층·170 m)보다 낮은 이전 안 기준 모형이에요.');
    expect(preNoticeText({ ...dogok, notice: { ...dogok.notice, max_floors: null } })).toBe(MASSING_COPY.preNotice);
  });
  it('MCP 묶음에 들어가는 model.ts에 이 함수가 없다(묶음 해시 그대로)', () => {
    expect(read('src', 'features', 'map', 'future', 'model.ts')).not.toContain('preNoticeText');
    expect(read('api', '_lib', 'mcpBundle.js')).not.toContain('보다 낮은 이전 안');
  });
});

describe('P63-2d D266 H-06 문구', () => {
  it('ⓘ·줄 아래 "이용 조건 때문에 보여 드리지 않아요", 화면 검사 실행기 글과 같음', () => {
    expect(REF_LAYERS_OFF_SHORT).toBe('이용 조건 때문에 보여 드리지 않아요');
    expect(REF_LAYERS_OFF_NOTE.startsWith(REF_LAYERS_OFF_SHORT)).toBe(true);
    expect(read('scripts', 'review', 'screens.ts')).toContain(`REVIEW_REF_LAYERS_OFF_SHORT = '${REF_LAYERS_OFF_SHORT}'`);
    expect(read('docs', 'review', 'GATES.md')).toContain('결정됨: 끈 채로(2026-11-30)');
  });
});

describe('P63-2d 할 일 묶음', () => {
  const base: TodoInput = { previewGates: [], gateTimes: new Map(), humanOpen: new Set(), projects: [], massing: [], landPrice: null, pendingExceptions: [] };
  it('공개 뒤 줄: 삭제할 Vercel 프로젝트는 굵게·운영 삭제 금지, 운영키·일괄 승인 대조', () => {
    const rows = myTodoRows(base);
    const del = rows.find((r) => r.key === 'vercel-delete')!;
    expect(del.group).toBe('after');
    for (const p of VERCEL_DELETE_PROJECTS) expect(del.task).toContain(`**${p}**`);
    expect(VERCEL_DELETE_PROJECTS).not.toContain('propedia-prototype-mcp');
    expect(del.task).toContain('propedia-prototype-mcp(운영)는 절대 삭제 금지');
    const vp = read('docs', 'review', 'VERCEL_PROJECTS.md');
    for (const p of VERCEL_DELETE_PROJECTS) expect(vp).toContain(`**\`${p}\`**`);
    expect(vp).toContain('[!CAUTION]');
  });
  it('결정됨 줄이 공개 전·뒤 요약 모두에 있다', () => {
    const rows = myTodoRows(base);
    expect(remainingSummary(rows).join('\n')).toContain(`결정됨 — ${DECIDED_P63_2D.join(' · ')}`);
    const after = remainingSummary(rows, { on: '2026-11-30 10:00', commit: 'abc1234' }).join('\n');
    expect(after.startsWith('## 공개 뒤 영현이 할 일')).toBe(true);
    expect(after).toContain('abc1234');
    expect(myTodoMarkdown(rows, { on: '', commit: 'abc1234' })).toContain('## 공개 뒤 영현이 할 일');
  });
  it('RELEASE_RUNBOOK 공개 기록 읽기: 운영 커밋 칸이 비면 null', () => {
    expect(releaseRecordIn('| 공개한 날·시각 | |\n| 운영 커밋 | |')).toBeNull();
    expect(releaseRecordIn('| 공개한 날·시각 | 2026-11-30 12:00 KST |\n| 운영 커밋 | abc1234 |')).toEqual({ on: '2026-11-30 12:00 KST', commit: 'abc1234' });
  });
});
