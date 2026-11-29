/**
 * P56 D192 "이 동에 걸린 고시"(reg_dong_notice): 단지 법정동에 동 단위 고시(구 전체·서울 전체가 아닌 것)가 있을 때만, 세 목적 같은 문장,
 * 순서 = 규제 규칙 맨 뒤·선호 조건 앞(10), 근거 링크 = 그 동 고시의 저장소 원문 링크(허용 도메인만, news.seoul.go.kr 포함), 판정 영향 없음. P56_PRINT=1이면 고시 목록·해당 단지 수.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import YAML from 'yaml';
import { dongNoticesOf } from '../src/domain/dongNotices';
import { applicableRules, orderedRules } from '../src/domain/purposeView';
import { sourceDomainOk } from '../src/data/personaRules';
import type { GosiFile } from '../src/data/gosi';
import type { ProsCons } from '../src/domain/prosConsRules';
import { PersonaRulesFileSchema } from '../src/data/personaRules';

const ROOT = path.resolve(__dirname, '..');
const gosi = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'gosi.json'), 'utf8')) as GosiFile;
const persona = PersonaRulesFileSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'persona-rules.json'), 'utf8')));
const complexes = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complexes.json'), 'utf8')) as { complexes: { bjd_code: string }[] }).complexes;
const offi = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'officetels-complexes.json'), 'utf8')) as { complexes: { bjd_code: string }[] }).complexes;
const pc: ProsCons = { good: [], short: [], rules: [], undetermined: [], noBudget: false };
const NONE = { areaRegs: { adjusted: false, speculation: false }, redevelopment: null };
const SENTENCE = '이 동에는 따로 걸린 고시가 있어요. 내용과 기간은 원문에서 확인하세요.';

describe('P56 동 단위 고시', () => {
  it('동 단위 고시 목록: 압구정 D1·D5, 대치 D10, 일원 D9 — 구 전체(D4)·서울 전체(D6~D8)는 빼고', () => {
    expect(dongNoticesOf(gosi, '1168011000').map((d) => d.docId)).toEqual(['D1', 'D5']);
    expect(dongNoticesOf(gosi, '1168010600').map((d) => d.docId)).toEqual(['D10']);
    expect(dongNoticesOf(gosi, '1168011400').map((d) => d.docId)).toEqual(['D9']);
    expect(dongNoticesOf(gosi, '1168010100')).toEqual([]);
    expect(dongNoticesOf(null, '1168011000')).toEqual([]);
    const dongs = new Set(['1168011000', '1168010600', '1168011400']);
    const n = [...complexes, ...offi].filter((c) => dongs.has(c.bjd_code)).length;
    expect(n).toBeGreaterThan(0);
    if (process.env.P56_PRINT)
      console.log(`[P56 동 고시] ${[...dongs].map((b) => `${b}: ${dongNoticesOf(gosi, b).map((d) => `${d.docId} ${d.title} ${d.url ?? '(링크 없음)'}`).join(' / ')}`).join(' || ')} · 해당 단지 ${n}곳`);
  });
  it('해당 조건·세 목적 같은 문장·순서 10(규제 맨 뒤·선호 조건 앞)', () => {
    const notices = dongNoticesOf(gosi, '1168011000');
    expect(applicableRules(pc, { ...NONE, dongNotices: notices }).has('reg_dong_notice')).toBe(true);
    expect(applicableRules(pc, { ...NONE, dongNotices: [] }).has('reg_dong_notice')).toBe(false);
    const r = persona.rules.find((x) => x.id === 'reg_dong_notice')!;
    expect(r.my_case).toEqual({ first_home: SENTENCE, move_up: SENTENCE, remote_investor: SENTENCE });
    expect(r.verified).toBe(true); // P63-2d H-57 영현 일괄 승인
    for (const p of ['first_home', 'move_up', 'remote_investor'] as const) {
      expect(r.order[p]).toBe(10);
      const regMax = Math.max(...persona.rules.filter((x) => x.id.startsWith('reg_') && x.id !== 'reg_dong_notice').map((x) => x.order[p] ?? 0));
      const prefMin = Math.min(...persona.rules.filter((x) => x.id.startsWith('pref.')).map((x) => x.order[p] ?? 99));
      expect(regMax).toBeLessThan(10);
      expect(prefMin).toBeGreaterThan(10);
    }
  });
  it('근거 링크: 그 동 고시 저장소 원문 링크(허용 도메인)만, news.seoul.go.kr 허용', () => {
    const items = orderedRules('first_home', applicableRules(pc, { ...NONE, dongNotices: dongNoticesOf(gosi, '1168011000') }), persona, (x) => x);
    const dn = items.find((i) => i.id === 'reg_dong_notice')!;
    expect(dn.sources.map((s) => s.url)).toEqual(['https://www.gangnam.go.kr/board/B_000046/1075080/view.do?mid=ID05_0410']);
    expect(dn.note).toContain('외 1건');
    expect(sourceDomainOk('https://news.seoul.go.kr/citybuild/?p=528131')).toBe(true);
    // P57 보충: 링크가 없는 고시(대치동 D10)만 있으면 근거 없음("근거 준비 중") — 다른 동 고시(압구정 D5) yaml 출처로 떨어지지 않는다
    const d10 = orderedRules('first_home', applicableRules(pc, { ...NONE, dongNotices: dongNoticesOf(gosi, '1168010600') }), persona, (x) => x).find((i) => i.id === 'reg_dong_notice')!;
    expect(d10.sources).toEqual([]);
  });
  it('판정에 쓰지 않음: 판정 코드가 동 고시를 읽지 않는다', () => {
    for (const f of ['src/engine/fit.ts', 'src/domain/countData.ts', 'src/engine/fitCoverage.ts']) expect(fs.readFileSync(path.join(ROOT, f), 'utf8')).not.toMatch(/dongNotice/);
    const y = YAML.parse(fs.readFileSync(path.join(ROOT, 'data', 'rules', 'persona-rules.yaml'), 'utf8')) as { rules: { id: string }[] };
    expect(y.rules.some((r) => r.id === 'reg_dong_notice')).toBe(true);
  });
});
