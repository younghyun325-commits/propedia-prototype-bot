import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  RULES_YAML_PATH,
  parseRulesYaml,
  sortRules,
  toRulesFile,
  validateRules,
} from '../scripts/build-rules';

function validRow(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    rule_key: 'test.ratio',
    version: 1,
    category: 'ltv',
    label: '테스트 비율',
    condition: {},
    value: { ratio: 0.4 },
    unit: 'ratio',
    effective_from: '2025-10-16',
    effective_to: null,
    source_title: '테스트',
    source_url: null,
    checked_on: '2026-11-14',
    verified: false,
    note: '',
    ...over,
  };
}

function expectFail(raw: unknown, pattern: RegExp) {
  const r = validateRules(raw);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.errors.join('\n')).toMatch(pattern);
}

describe('build-rules 검증', () => {
  it('실제 rules.yaml이 통과한다', () => {
    const r = parseRulesYaml(fs.readFileSync(RULES_YAML_PATH, 'utf8'));
    if (!r.ok) throw new Error(r.errors.join('\n'));
    expect(r.rules.length).toBe(48); // P34 건물 규칙 3개, P36 미래 층고 1개
    const file = toRulesFile(r.rules, '2026-11-14T00:00:00.000Z');
    expect(file.rule_count).toBe(48);
    expect(file.unverified_count).toBe(48); // P23 D5: 검증 기록 없던 8개를 확인 전으로 되돌림
  });

  it('정상 행 하나는 통과한다', () => {
    expect(validateRules([validRow()]).ok).toBe(true);
  });

  it('중복 (rule_key, version)은 실패한다', () => {
    expectFail([validRow(), validRow()], /2번째 행 \(test\.ratio\).*중복/);
  });

  it('effective_from > effective_to는 실패한다', () => {
    expectFail(
      [validRow({ effective_from: '2026-01-01', effective_to: '2025-12-31' })],
      /1번째 행 \(test\.ratio\)의 'effective_to' 필드: .*늦습니다/,
    );
  });

  it('verified true + value null은 실패한다', () => {
    expectFail(
      [validRow({ verified: true, value: null })],
      /'value' 필드: verified가 true인데 value가 null/,
    );
  });

  it('정렬되지 않은 bands는 실패한다', () => {
    expectFail(
      [
        validRow({
          unit: 'man_won',
          value: {
            bands: [
              { max_price_man: 250000, cap_man: 40000 },
              { max_price_man: 150000, cap_man: 60000 },
              { max_price_man: null, cap_man: 20000 },
            ],
          },
        }),
      ],
      /오름차순이 아닙니다/,
    );
  });

  it('마지막이 아닌 구간의 null은 실패한다', () => {
    expectFail(
      [
        validRow({
          unit: 'man_won',
          value: {
            bands: [
              { max_price_man: null, cap_man: 60000 },
              { max_price_man: null, cap_man: 20000 },
            ],
          },
        }),
      ],
      /마지막 구간이 아닌데/,
    );
  });

  it('필수 필드가 없으면 실패한다', () => {
    const row = validRow();
    delete row.label;
    expectFail([row], /'label' 필드: 필수 필드가 없습니다/);
  });

  it('value 형식과 unit이 다르면 실패한다', () => {
    expectFail([validRow({ unit: 'pp', value: { ratio: 0.4 } })], /unit 'pp'와 맞지 않습니다/);
  });

  it('날짜 형식이 틀리면 실패한다', () => {
    expectFail([validRow({ checked_on: '2026/11/14' })], /'checked_on' 필드: 날짜 형식/);
    expectFail([validRow({ effective_from: '2026-02-30' })], /'effective_from' 필드: 날짜 형식/);
  });

  it('category, rule_key, version 순으로 정렬한다', () => {
    const r = validateRules([
      validRow({ rule_key: 'b.x', category: 'ltv' }),
      validRow({ rule_key: 'a.x', category: 'dsr' }),
      validRow({ rule_key: 'a.y', category: 'ltv', version: 2 }),
      validRow({ rule_key: 'a.y', category: 'ltv', version: 1 }),
    ]);
    if (!r.ok) throw new Error(r.errors.join('\n'));
    expect(sortRules(r.rules).map((x) => `${x.category}/${x.rule_key}@${x.version}`)).toEqual([
      'dsr/a.x@1',
      'ltv/a.y@1',
      'ltv/a.y@2',
      'ltv/b.x@1',
    ]);
  });
});

describe('build-rules 오류 문구', () => {
  it('형식이 틀린 값은 "없음"이 아니라 형식 오류로 알린다', () => {
    const r = validateRules([
      {
        rule_key: 'test.ratio',
        version: 1,
        category: 'ltv',
        label: '테스트',
        condition: {},
        value: null,
        unit: 'ratio',
        effective_from: '2025-10-16',
        effective_to: null,
        source_title: null,
        source_url: null,
        checked_on: '2026-11-14',
        verified: 'maybe',
        note: '',
      },
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors[0]).toContain("'verified' 필드: verified는 true/false여야 합니다");
      expect(r.errors[0]).toContain('"maybe"');
    }
  });
});

describe('build-rules 오류 모아 출력', () => {
  it('타입 오류가 있는 행이 있어도 나머지 검사를 끝까지 돌려 3개를 모두 출력한다', () => {
    const yamlText = `
- rule_key: bad.type
  version: 1
  category: cap
  label: 타입 오류와 정렬 오류가 같이 있는 행
  condition: {}
  value:
    bands:
      - { max_price_man: 250000, cap_man: 40000 }
      - { max_price_man: 150000, cap_man: 60000 }
      - { max_price_man: null, cap_man: 20000 }
  unit: man_won
  effective_from: 2025-10-16
  effective_to: null
  source_title: 테스트
  source_url: null
  checked_on: 2026-11-14
  verified: maybe
  note: ''
- rule_key: dup.key
  version: 1
  category: ltv
  label: 정상
  condition: {}
  value: { ratio: 0.4 }
  unit: ratio
  effective_from: 2025-10-16
  effective_to: null
  source_title: 테스트
  source_url: null
  checked_on: 2026-11-14
  verified: false
  note: ''
- rule_key: dup.key
  version: 1
  category: ltv
  label: 중복
  condition: {}
  value: { ratio: 0.4 }
  unit: ratio
  effective_from: 2025-10-16
  effective_to: null
  source_title: 테스트
  source_url: null
  checked_on: 2026-11-14
  verified: false
  note: ''
`;
    const r = parseRulesYaml(yamlText);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toHaveLength(3);
    const all = r.errors.join('\n');
    expect(all).toMatch(/1번째 행 \(bad\.type\)의 'verified' 필드: verified는 true\/false/);
    expect(all).toMatch(
      /1번째 행 \(bad\.type\)의 'value\.bands\.1\.max_price_man' 필드: .*오름차순이 아닙니다/,
    );
    expect(all).toMatch(/3번째 행 \(dup\.key\).*중복/);
  });

  it('타입 오류 행에서도 날짜 순서·verified+null을 검사한다', () => {
    const r = validateRules([
      validRow({
        version: 'x',
        verified: true,
        value: null,
        effective_from: '2026-01-01',
        effective_to: '2025-01-01',
      }),
    ]);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    // P20 A-4: verified true인데 verified_on·source_url·verified_by가 없어서 하나 더
    expect(r.errors).toHaveLength(4);
    expect(r.errors.join('\n')).toMatch(/verified_on·source_url·verified_by/);
    expect(r.errors.join('\n')).toMatch(/'version' 필드/);
    expect(r.errors.join('\n')).toMatch(/늦습니다/);
    expect(r.errors.join('\n')).toMatch(/verified가 true인데/);
  });
});
