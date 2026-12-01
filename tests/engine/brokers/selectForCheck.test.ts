/**
 * A09a-1 E 통화 대상 사무소 고르기 — 규칙 표 테스트(단계 순서·단계 안 거리 순·4곳 상한·제외 5가지·후보 부족·대표자명 칸 없음)
 * + 표본 4곳 실제 자료(상세 화면과 같은 묶음·거리, docs/pivot/CHECK_FLOW.md에 기록한 값).
 */
import path from 'node:path';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { selectForCheck, type BrokerRow } from '../../../src/engine/brokers/selectForCheck';
import { brokersNear } from '../../../src/engine/brokersNear';
import { loadListupData } from '../../../scripts/listup/loadData';
import { SAMPLE_IDS } from '../../app/complex/samples';
import { fromUrlId } from '../../../src/domain/complexId';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const CX = { bjd_code: '1168010600', pnu_list: ['1168010600109990000'], center: { lat: 37.5, lng: 127.06 } };
const ADJ = { '1168010600': ['1168010300'] };
// 위도 0.001도 ≈ 111m
const b = (id: string, over: Partial<BrokerRow> = {}): BrokerRow => ({ id, name: `사무소${id}`, bjd_code: '1168010600', pnu: null, lon: 127.06, lat: 37.5, ...over });
const none = new Set<string>();
const noCalls = new Map<string, { today: number; week: number }>();
const run = (brokers: BrokerRow[], over: Partial<Parameters<typeof selectForCheck>[0]> = {}) =>
  selectForCheck({ cx: CX, brokers, adjacency: ADJ, optOut: none, callCounts: noCalls, ...over });

describe('A09a-1 selectForCheck 규칙 표', () => {
  it('단계 순서: 단지 안 → 같은 법정동 → 인접 동(단계가 거리보다 먼저)', () => {
    const r = run([
      b('adj', { bjd_code: '1168010300', lat: 37.5001 }),
      b('dong', { lat: 37.503 }),
      b('in', { pnu: '1168010600109990000', lat: 37.509 }),
    ]);
    expect(r.selected.map((s) => [s.reg_no, s.stage])).toEqual([
      ['in', 'in_complex'],
      ['dong', 'same_dong'],
      ['adj', 'adjacent'],
    ]);
  });
  it('같은 단계 안에서는 직선거리 가까운 순(거리 모르는 곳은 뒤, 같으면 이름)', () => {
    const r = run([b('3', { lat: 37.503 }), b('1', { lat: 37.501 }), b('x', { lat: null, lon: null }), b('2', { lat: 37.502 })]);
    expect(r.selected.map((s) => s.reg_no)).toEqual(['1', '2', '3', 'x']);
    expect(r.selected[3]!.dist_m).toBeNull();
  });
  it('최대 4곳', () => {
    const r = run(['1', '2', '3', '4', '5', '6'].map((i, k) => b(i, { lat: 37.5 + k * 0.001 })));
    expect(r.selected).toHaveLength(4);
    expect(run(['1', '2'].map((i) => b(i)), { max: 4 }).selected).toHaveLength(2);
  });
  it('제외: 영업 중 아님 · 업무정지 · 수신 거부 · 오늘 1회 · 이번 주 3회 — 다음 후보로 채움', () => {
    const r = run(
      [
        b('closed', { status: '휴업', lat: 37.5001 }),
        b('stop', { status: '업무정지', lat: 37.5002 }),
        b('opt', { lat: 37.5003 }),
        b('today', { lat: 37.5004 }),
        b('week', { lat: 37.5005 }),
        b('week2', { lat: 37.5006 }),
        b('ok1', { lat: 37.501 }),
        b('ok2', { lat: 37.502 }),
      ],
      {
        optOut: new Set(['opt']),
        callCounts: new Map([
          ['today', { today: 1, week: 1 }],
          ['week', { today: 0, week: 3 }],
          ['week2', { today: 0, week: 2 }],
        ]),
      },
    );
    expect(r.selected.map((s) => s.reg_no)).toEqual(['week2', 'ok1', 'ok2']);
    expect(r.skipped).toEqual([
      { reg_no: 'closed', reason: 'not_open' },
      { reg_no: 'stop', reason: 'suspended' },
      { reg_no: 'opt', reason: 'opt_out' },
      { reg_no: 'today', reason: 'called_today' },
      { reg_no: 'week', reason: 'called_week' },
    ]);
  });
  it('후보 부족: 0곳 · 3곳', () => {
    expect(run([]).selected).toEqual([]);
    expect(run([b('other', { bjd_code: '1168011800' })]).selected).toEqual([]);
    expect(run(['1', '2', '3'].map((i) => b(i))).selected).toHaveLength(3);
  });
  it('결과에 대표자명 칸이 없다(대표자 칸이 든 행을 받아도)', () => {
    const r = run([{ ...b('1'), rep_name: '홍길동' } as BrokerRow]);
    expect(Object.keys(r.selected[0]!).sort()).toEqual(['bjd_code', 'dist_m', 'name', 'reg_no', 'stage']);
    expect(JSON.stringify(r)).not.toContain('홍길동');
  });
});

describe('A09a-1 표본 4곳 실제 자료', () => {
  const data = loadListupData(ROOT);
  const brokers = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/brokers.json'), 'utf8')) as { brokers: BrokerRow[] }).brokers;
  const adjacency = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/bjd-adjacency.json'), 'utf8')) as { adjacency: Record<string, string[]> }).adjacency;
  for (const urlId of SAMPLE_IDS)
    it(urlId, () => {
      const row = data.master.complexes.find((r) => r.cx_id === fromUrlId(urlId))!;
      const r = selectForCheck({ cx: row, brokers, adjacency, optOut: none, callCounts: noCalls });
      expect(r.selected.length).toBeLessThanOrEqual(4);
      expect(r.skipped).toEqual([]);
      // 같은 묶음·같은 거리(상세 화면 brokersNear)
      const near = brokersNear({ bjd_code: row.bjd_code, pnus: row.pnu_list, lon: row.center?.lng ?? null, lat: row.center?.lat ?? null }, brokers, { includeAdjacent: true, adjacency, sort: 'distance' });
      for (const s of r.selected) {
        const n = near.items.find((x) => x.broker.id === s.reg_no)!;
        expect([n.group, n.dist_m]).toEqual([s.stage, s.dist_m]);
      }
    });
});
