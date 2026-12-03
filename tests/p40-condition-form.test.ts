/**
 * P40 C-1 조건 항목 한 파일(domain/conditionForm): 모든 프로필 키에 정의가 하나씩, 이름 겹침 없음, 묶음 6개 이하,
 * ask 글자 한도(질문 40자·선택지 12자·5개 이하·'잘 모르겠어요' 늘 있음), 구간 경계는 이미 있는 config 숫자만(규칙 숫자와 겹치지 않음),
 * 판정 필요 항목 = 조사 결과(보유 자산·대출·연소득), AI가 채우는 항목 = 프로필 allowAi, toFormSchema 스냅숏, 프로필 이름 = conditionForm 이름.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CONDITION_DEFS,
  CONDITION_GROUPS,
  askAnswerValue,
  conditionDef,
  conditionLabel,
  toFormSchema,
} from '../src/domain/conditionForm';
import { FIELD_DEFS, FIELD_KEYS } from '../src/engine/conditions/fields';
import { ASSET_RANGES } from '../src/lib/quickStart';
import { numbersIn, ruleNumberSet } from '../src/lib/glossaryCheck';
import { forbiddenIn } from '../src/lib/wording';
import type { Rule } from '../src/data/types';

const chars = (s: string) => [...s].length;

describe('P40 C-1 항목 정의', () => {
  it('모든 프로필 키에 정의가 정확히 하나씩(키 집합이 같음)', () => {
    const keys = CONDITION_DEFS.map((d) => d.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual([...FIELD_KEYS].sort());
  });
  it('이름(label) 겹침 없음, 묶음 6개 이하·모든 묶음에 항목이 있음', () => {
    const labels = CONDITION_DEFS.map((d) => d.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(CONDITION_GROUPS.length).toBeLessThanOrEqual(6);
    for (const g of CONDITION_GROUPS) expect(CONDITION_DEFS.some((d) => d.group === g.id), g.id).toBe(true);
    for (const d of CONDITION_DEFS) expect(CONDITION_GROUPS.map((g) => g.id)).toContain(d.group);
  });
  it('프로필 필드 이름 = conditionForm 이름(engine/conditions/fields에 이름 글자가 없음)', () => {
    for (const d of FIELD_DEFS) expect(d.label, d.key).toBe(conditionLabel(d.key));
    const src = fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'conditions', 'fields.ts'), 'utf8');
    for (const d of CONDITION_DEFS) if (d.key !== 'conditions.moveIn') expect(src.includes(`label: '${d.label}'`), d.label).toBe(false);
  });
  it('AI가 채우는 항목(aiFill) = 프로필 allowAi(돈·대출은 받지 않음)', () => {
    for (const d of FIELD_DEFS) expect(conditionDef(d.key)!.aiFill, d.key).toBe(d.allowAi);
  });
  it('판정에 필요한 항목 = 조사 결과(docs/plan/P40-condition-survey.md 5절)', () => {
    // P46 D112·D114: 대출은 묻지 않고 늘 계산(연소득이 없으면 집값 기준) → 판정에 꼭 필요한 항목은 예산 하나
    expect(CONDITION_DEFS.filter((d) => d.neededForFit).map((d) => d.key).sort()).toEqual(['funding.totalAssetsMan']);
  });
  it('문구에 금지어 없음(이름·값 이름·질문·선택지·설명)', () => {
    for (const d of CONDITION_DEFS) {
      const texts = [d.label, d.llmHint, ...Object.values(d.valueLabels ?? {}), d.ask?.question ?? '', ...(d.ask?.options.map((o) => o.label) ?? [])];
      for (const t of texts) expect(forbiddenIn(t), `${d.key}: ${t}`).toEqual([]);
    }
  });
});

describe('P40 C-1 팝업 질문(ask)', () => {
  const asked = CONDITION_DEFS.filter((d) => d.ask);
  it('질문 40자 이하, 선택지 5개 이하·각 12자 이하, 잘 모르겠어요 늘 있음, order 겹침 없음', () => {
    for (const d of asked) {
      expect(chars(d.ask!.question), d.ask!.question).toBeLessThanOrEqual(40);
      expect(d.ask!.options.length).toBeGreaterThan(0);
      expect(d.ask!.options.length).toBeLessThanOrEqual(5);
      for (const o of d.ask!.options) expect(chars(o.label), o.label).toBeLessThanOrEqual(12);
      // P46 D111: 예산 문항만 '잘 모르겠어요'가 없다(건너뛸 수 없음, 직접 입력 칸이 있음)
      expect(d.ask!.allowUnknown).toBe(d.key !== 'funding.totalAssetsMan');
      expect(!!d.ask!.allowManual).toBe(d.key === 'funding.totalAssetsMan');
    }
    const orders = asked.map((d) => d.ask!.order);
    expect(new Set(orders).size).toBe(orders.length);
  });
  it('P31 질문 3개 문장·선택지를 옮김(뜻 그대로)', () => {
    expect(conditionDef('listing.use')!.ask!.question).toBe('이 집을 어떻게 쓸 건가요?');
    expect(conditionDef('listing.assetTypes')!.ask!.question).toBe('어떤 집을 찾나요?');
    // P46 D111 이름 "집 사는 데 쓸 수 있는 돈(보유 자산 합계)", D112 대출 문항 없음
    expect(conditionDef('funding.totalAssetsMan')!.ask!.question).toBe('집 사는 데 쓸 수 있는 돈(보유 자산 합계)은 얼마쯤인가요?');
    expect(conditionDef('funding.loanChoice')!.ask).toBeUndefined();
    expect(conditionDef('listing.use')!.ask!.options.map((o) => o.label)).toEqual(['직접 살 거예요', '전세를 줄 거예요', '월세를 줄 거예요']);
  });
  it('숫자 항목은 이미 있는 구간(ASSET_RANGES)만, 경계가 규칙 숫자와 겹치지 않음. 구간이 없는 숫자 항목은 묻지 않음', () => {
    const assets = conditionDef('funding.totalAssetsMan')!.ask!;
    expect(assets.options.map((o) => o.value)).toEqual(ASSET_RANGES.map((r) => r.id));
    const rules = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'rules.json'), 'utf8')) as { rules: Rule[] };
    const set = ruleNumberSet(rules.rules);
    for (const o of assets.options) for (const n of numbersIn(o.label)) expect(set.has(n), `${o.label}: ${n}`).toBe(false);
    for (const d of CONDITION_DEFS) if (d.kind === 'number' && d.key !== 'funding.totalAssetsMan') expect(d.ask, d.key).toBeUndefined();
  });
  it('답 → 값: 구간은 아래쪽 값, 대출은 묻지 않음(P46), 여러 개는 선택지 순서', () => {
    expect(askAnswerValue('funding.totalAssetsMan', ['r3'])).toEqual({ value: ASSET_RANGES[2]!.lowMan });
    expect(askAnswerValue('funding.loanChoice', ['later'])).toBeNull();
    expect(askAnswerValue('funding.loanChoice', ['none'])).toBeNull();
    expect(askAnswerValue('regions.band', ['40+', '20'])).toEqual({ value: ['20', '40+'] });
    expect(askAnswerValue('listing.use', ['jeonse'])).toEqual({ value: 'jeonse' });
    expect(askAnswerValue('listing.use', [])).toBeNull();
    expect(askAnswerValue('listing.use', ['nope'])).toBeNull();
    expect(askAnswerValue('conditions.dongs', ['x'])).toBeNull();
  });
});

describe('P40 C-1 toFormSchema(P42 MCP용, 화면·주소에 노출하지 않음)', () => {
  it('AI가 채울 수 있는 항목만, 돈·대출 없음', () => {
    const s = toFormSchema();
    expect(s.version).toBe(1);
    expect(s.fields.some((f) => f.group === 'money' || f.group === 'loan')).toBe(false);
    expect(s.fields.map((f) => f.key)).toEqual(CONDITION_DEFS.filter((d) => d.aiFill).map((d) => d.key));
  });
  it('스냅숏', () => {
    expect(toFormSchema()).toMatchSnapshot();
  });
  // P41: 원격 MCP(src/mcp — 서버 함수 묶음)와 '내 AI로 채우기' 안내문(lib/aiFillGuide)만 부른다. 그 밖의 화면 코드는 부르지 않는다
  it('부르는 곳은 src/mcp와 lib/aiFillGuide뿐', () => {
    const allowed = [path.join('src', 'mcp') + path.sep, path.join('src', 'lib', 'aiFillGuide.ts')];
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name) && !p.endsWith(path.join('domain', 'conditionForm.ts')) && fs.readFileSync(p, 'utf8').includes('toFormSchema')) hits.push(p);
      }
    };
    walk(path.join(process.cwd(), 'src'));
    expect(hits.filter((h) => !allowed.some((a) => h.includes(a)))).toEqual([]);
  });
});
