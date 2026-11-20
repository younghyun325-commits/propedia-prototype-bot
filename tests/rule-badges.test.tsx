/**
 * P20 A-3 규칙 "확인 전"·"반영 안 됨" 표시 전수 검사. 시나리오 1~4 × S01~S17을 렌더하면서 엔진이 실제로 꺼낸 규칙(src/engine/ruleSpy.ts)을 모은다.
 *  1) 표시 검사: 규칙 기반 숫자 표식([data-calc-rules] — RuleMark·TraceButton, [data-rule] — RuleChip)마다 가장 가까운 카드·행 안에
 *     - 값이 있는 미검증 규칙 → 보이는 "확인 전"/"원문 대조 전"
 *     - 값이 없는(null) 규칙 → 보이는 "반영 안 됨"류 문구(이유)
 *  2) 빠짐 검사: 그 화면에서 읽힌 미검증·null 규칙은 화면 어딘가에 표식이 있거나, NOT_SHOWN 허용 목록(이유)에 있어야 한다.
 *     "읽혔지만 그 규칙으로 만든 숫자가 이 화면에 없음"만 허용 목록에 둔다.
 *  3) P30 규제 문구: regulations.yaml 문구가 보이는 칸([data-regulation] — 칩·요약·인스펙터·필지 패널 판정)마다, 그 규제가 확인 전(verified false)이면
 *     같은 칸(칩·고시 항목·인스펙터 패널·카드) 안에 보이는 "확인 전"이 있어야 한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { FLOW_ORDER, installFetch, renderReady } from './helpers/smokeHarness';
import { setRuleSpy, type RuleUse } from '../src/engine/ruleSpy';
import { useAppLayer } from '../src/features/map/state/appLayer';
import type { PresetId } from '../src/dev/presets';
import type { ScreenId } from '../src/screens';
import { NOT_SHOWN, visibleText, CARD_SELECTOR, NULL_TEXT_RE, UNVERIFIED_TEXT_RE } from './helpers/ruleBadges';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

const REGULATIONS = new Map(
  (JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/regulations.json'), 'utf8')) as {
    regulations: { id: string; verified: boolean }[];
  }).regulations.map((r) => [r.id, r]),
);
/** 규제 문구 칸 → 배지를 찾을 범위(가장 가까운 것) */
const REGULATION_SCOPE = [
  '[data-testid="regulation-chip"]',
  '[data-testid="notice-chip"]',
  '[data-testid="feed-card"]',
  '[data-testid="gosi-item"]',
  '[data-testid="parcel-land-permit"]',
  '[data-testid="right-panel"]',
].join(', ');

const RULES = new Map(
  (JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/rules.json'), 'utf8')) as {
    rules: { rule_key: string; verified: boolean; value: unknown }[];
  }).rules.map((r) => [r.rule_key, r]),
);

beforeEach(() => {
  installFetch();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  setRuleSpy(null);
  cleanup();
  vi.unstubAllGlobals();
});

export async function auditScreen(p: PresetId, id: ScreenId): Promise<string[]> {
  const used = new Map<string, RuleUse>();
  setRuleSpy((u) => used.set(u.rule_key, u));
  await renderReady(p, id);
  setRuleSpy(null);
  const problems: string[] = [];
  const annotated = new Set<string>();
  for (const el of document.querySelectorAll<HTMLElement>('[data-calc-rules], [data-rule]')) {
    const keys = (el.getAttribute('data-calc-rules') ?? el.getAttribute('data-rule') ?? '').split(/\s+/).filter(Boolean);
    const card = (el.closest(CARD_SELECTOR) as HTMLElement | null) ?? el.parentElement!;
    const vis = visibleText(card);
    for (const k of keys) {
      annotated.add(k);
      SHOWN.set(k, new Set([...(SHOWN.get(k) ?? []), id]));
      const r = RULES.get(k);
      if (!r || r.verified) continue;
      if (r.value === null) {
        if (!NULL_TEXT_RE.test(vis)) problems.push(`${id} ${k}(값 없음): 같은 카드에 "반영 안 됨"류 문구 없음 — …${vis.slice(0, 80)}…`);
      } else if (!UNVERIFIED_TEXT_RE.test(vis)) {
        problems.push(`${id} ${k}: 같은 카드에 "확인 전" 표시 없음 — …${vis.slice(0, 80)}…`);
      }
    }
  }
  // 3) P30 규제 문구 칸의 확인 전 배지
  for (const el of document.querySelectorAll<HTMLElement>('[data-regulation]')) {
    const reg = REGULATIONS.get(el.getAttribute('data-regulation') ?? '');
    if (!reg || reg.verified) continue;
    const box = (el.closest(REGULATION_SCOPE) as HTMLElement | null) ?? (el.closest(CARD_SELECTOR) as HTMLElement | null) ?? el;
    const vis = visibleText(box);
    if (!UNVERIFIED_TEXT_RE.test(vis)) problems.push(`${id} 규제 ${reg.id}: 같은 칸에 "확인 전" 표시 없음 — …${vis.slice(0, 80)}…`);
  }
  const allow = NOT_SHOWN[id] ?? {};
  for (const u of used.values()) {
    if (u.verified) continue; // P23 D5: 가정(assumption.*) 규칙도 확인 전이면 표식이 있어야 한다
    if (annotated.has(u.rule_key) || allow[u.rule_key]) continue;
    problems.push(`${id} ${u.rule_key}${u.valueNull ? '(값 없음)' : ''}: 읽혔지만 화면에 표식이 없음`);
  }
  cleanup();
  return problems;
}

const ALL: string[] = [];
/** 규칙 → 표식이 보인 화면(시나리오 1~4 합). RULE_SCREENS_WRITE에 경로가 있으면 쓴다(npm run report:rules) */
const SHOWN = new Map<string, Set<string>>();
afterAll(() => {
  if (process.env.RULE_SCREENS_WRITE)
    fs.writeFileSync(
      process.env.RULE_SCREENS_WRITE,
      `${JSON.stringify(Object.fromEntries([...SHOWN].sort().map(([k, v]) => [k, [...v].sort()])), null, 1)}\n`,
      'utf8',
    );
  if (process.env.RULE_AUDIT_DUMP) fs.writeFileSync(process.env.RULE_AUDIT_DUMP, ALL.join('\n'), 'utf8');
});

const SCENARIOS: PresetId[] = ['baseline', 'hanyang7_jeonse', 'officetel_wolse', 'boundary'];

describe('P20 A-3 규칙 확인 전·반영 안 됨 표시', () => {
  for (const p of SCENARIOS)
    for (const id of FLOW_ORDER)
      it(`${p} ${id}`, async () => {
        const problems = await auditScreen(p, id);
        ALL.push(...problems.map((x) => `${p} ${x}`));
        expect(problems, problems.join('\n')).toEqual([]);
      });
});
