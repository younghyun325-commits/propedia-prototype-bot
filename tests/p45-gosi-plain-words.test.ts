/**
 * P45 D-1 쉬운 설명 글: 원고·종류 한 줄·화면 문구에 금지어·날짜가 없고, 계획(plan) 종류 한 줄에는 늘 "계획은 바뀔 수 있어요."(D110).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GOSI_KIND_EXPLAIN, PLAN_MAY_CHANGE } from '../src/config/gosiExplain';
import * as COPY from '../src/lib/gosiPlainCopy';
import { forbiddenIn } from '../src/lib/wording';
import { DATE_PATTERNS, PLAIN_EXTRA_FORBIDDEN, charCount } from '../scripts/gosiPlain/check';
import { GOSI_PLAIN_SOURCE, readPlainYaml } from '../scripts/build-gosi-plain';

// 저장소에 들어 있는 작은 원고 파일(GIS 원본 아님)
const PLAIN_YAML = path.join(process.cwd(), ...GOSI_PLAIN_SOURCE.split('/'));
const ENTRIES = readPlainYaml(fs.readFileSync(PLAIN_YAML, 'utf8'));
const bad = (t: string) => [...forbiddenIn(t), ...PLAIN_EXTRA_FORBIDDEN.filter((w) => t.includes(w)), ...DATE_PATTERNS.filter((re) => re.test(t)).map(String)];

describe('P45 쉬운 설명 글', () => {
  it('종류 한 줄 6개: 금지어·날짜·숫자 없음, 40자 안팎, 모두 검토 전, 근거는 모르면 null', () => {
    expect(Object.keys(GOSI_KIND_EXPLAIN).sort()).toEqual(['decision', 'designation', 'gongram', 'plan', 'press', 'restriction']);
    for (const [k, v] of Object.entries(GOSI_KIND_EXPLAIN)) {
      expect(bad(v.line), k).toEqual([]);
      expect(/\d/.test(v.line), k).toBe(false);
      expect(v.line.length, k).toBeLessThanOrEqual(45);
      expect(v.review).toBe('reviewed'); // P63-2d H-52 영현 일괄 승인
      expect(v.basis).toBeNull();
    }
  });

  it('계획(plan) 종류 한 줄에는 늘 "계획은 바뀔 수 있어요."', () => {
    expect(PLAN_MAY_CHANGE).toBe('계획은 바뀔 수 있어요.');
    expect(GOSI_KIND_EXPLAIN.plan.line.endsWith(PLAN_MAY_CHANGE)).toBe(true);
  });

  it('건별 원고 10건: 금지어·날짜 없음, 줄마다 45자 이하, 모두 검토 전', () => {
    expect(ENTRIES).toHaveLength(10);
    for (const e of ENTRIES) {
      expect(e.review_status).toBe('reviewed'); // P63-2d H-52 영현 일괄 승인
      expect(e.reviewed_by).toBe('영현');
      for (const l of e.lines) {
        expect(bad(l.text), l.text).toEqual([]);
        expect(charCount(l.text)).toBeLessThanOrEqual(45);
      }
    }
  });

  it('화면 문구(lib/gosiPlainCopy)에 금지어·날짜 없음', () => {
    for (const v of Object.values(COPY)) if (typeof v === 'string') expect(bad(v), v).toEqual([]);
    expect(bad(COPY.pageImageAlt('한양7차 재건축 정비계획(안) 공람', 4))).toEqual([]);
  });
});
