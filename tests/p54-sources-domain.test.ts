/**
 * P54 3-3 출처: 허용 도메인(하위 도메인 포함)만, found_on은 날짜 또는 null(저장소에 있던 링크), 잘못된 도메인·주소·found_on은 check:persona-rules가 거절,
 * 새 규칙 7개는 출처가 1개 이상, 결과 파일(public/data/persona-rules.json)이 YAML과 같음.
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SOURCE_DOMAINS, sourceDomainOk } from '../src/data/personaRules';
import { checkPersonaRules } from '../scripts/personaRules/check';
import { outOfSync, readPersonaRules } from '../scripts/check-persona-rules';
import { PERSONA_RULE_IDS, SPLIT_RULE_IDS } from '../src/domain/purposeView';

const ROOT = path.resolve(__dirname, '..');
type Doc = { version: 1; purposes: string[]; rules: { id: string; sources: { url: string; title: string; found_on: string | null }[] }[] };
const doc = () => structuredClone(readPersonaRules(ROOT)) as Doc;

describe('P54 출처 도메인', () => {
  it('허용 목록 8개, 하위 도메인 허용, 비슷한 이름·다른 스킴 거절', () => {
    expect(SOURCE_DOMAINS).toEqual(['law.go.kr', 'molit.go.kr', 'seoul.go.kr', 'gangnam.go.kr', 'mois.go.kr', 'wetax.go.kr', 'nts.go.kr', 'fsc.go.kr']);
    for (const ok of ['https://www.law.go.kr/법령/주택법', 'https://law.go.kr/x', 'https://news.seoul.go.kr/citybuild/?p=1', 'https://www.fsc.go.kr/po020201/27351'])
      expect(sourceDomainOk(ok), ok).toBe(true);
    for (const bad of ['https://weekly.khan.co.kr/a', 'https://fakelaw.go.kr/x', 'https://law.go.kr.evil.com/x', 'ftp://law.go.kr/x', 'javascript:alert(1)', '주택법', 'https://www.sdm.go.kr/x'])
      expect(sourceDomainOk(bad), bad).toBe(false);
  });
  it('지금 파일: 모든 링크가 허용 도메인, 새 규칙은 1개 이상, 결과 파일과 같음', () => {
    const d = doc();
    expect(checkPersonaRules(d, PERSONA_RULE_IDS)).toEqual([]);
    for (const r of d.rules) for (const s of r.sources) expect(sourceDomainOk(s.url)).toBe(true);
    for (const id of SPLIT_RULE_IDS) expect(d.rules.find((r) => r.id === id)!.sources.length).toBeGreaterThan(0);
    expect(outOfSync(d, ROOT)).toBeNull();
  });
  it('found_on: 날짜 또는 null 허용, 그 밖 거절', () => {
    const d = doc();
    const r = d.rules.find((x) => x.id === 'loan_limit')!;
    r.sources = [{ url: 'https://www.fsc.go.kr/a', title: 't', found_on: null }];
    expect(checkPersonaRules(d, PERSONA_RULE_IDS)).toEqual([]);
    r.sources = [{ url: 'https://www.fsc.go.kr/a', title: 't', found_on: '어제' }];
    expect(checkPersonaRules(d, PERSONA_RULE_IDS)[0]).toMatch(/^형식/);
  });
  it('잘못된 도메인은 문제로 적는다', () => {
    const d = doc();
    d.rules.find((x) => x.id === 'loan_limit')!.sources = [{ url: 'https://weekly.khan.co.kr/article/1', title: '언론', found_on: '2026-11-26' }];
    expect(checkPersonaRules(d, PERSONA_RULE_IDS)).toEqual(['loan_limit: sources 링크가 허용 도메인 밖이에요(https://weekly.khan.co.kr/article/1)']);
  });
  it('YAML과 결과 파일이 다르면 문제', () => {
    const d = doc();
    d.rules.find((x) => x.id === 'loan_limit')!.sources[0]!.title = '바뀐 제목';
    expect(outOfSync(d, ROOT)).toContain('YAML과 달라요');
  });
});
