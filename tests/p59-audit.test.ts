/**
 * P59 전체 점검 중 기존 테스트로 덮이지 않던 항목을 실제 자료로 고정한다(docs/review/P59_CHECKLIST.md의 증거).
 *  3-G6 강남구 14개 동 모두 "이 동에 걸린 고시" 근거 링크가 그 동 고시에서만 나온다(P56 보충 재발 방지)
 *  3-D4 H-55: 확인 전 규칙 문장(MCP purpose_view)에 숫자가 없다 — 4목적 × 단지 3곳(은마·한양7·자료 적은 단지)
 *  3-H5 D217 "n년까지예요" 대상 23곳 · 3-H7 연도별 거른 행 수에 앞뒤 해보다 크게 튀는 해가 없다
 *  3-I1 금지어 임시 예외는 목록 파일 한 곳(wording.ts)에만, 문장은 원래 자리(glossaryTerms.ts)에만
 *  3-E4 경매 목록을 가져오는 코드가 없다(링크 글자만)
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { GANGNAM_DONGS } from '../src/domain/dongNames';
import { dongNoticesOf } from '../src/domain/dongNotices';
import { applicableRules, orderedRules } from '../src/domain/purposeView';
import { PersonaRulesFileSchema } from '../src/data/personaRules';
import type { GosiFile } from '../src/data/gosi';
import type { ProsCons } from '../src/domain/prosConsRules';
import type { LinkCountData } from '../src/domain/linkCount';
import { getComplex, type FactsForAiOut } from '../src/mcp/tools';
import { readLocalData } from '../scripts/mcp/appCount';
import { PURPOSES } from '../src/domain/purpose';
import type { LandPriceFile, LandPriceSource } from '../src/data/landPrice';

const ROOT = path.resolve(__dirname, '..');
const json = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as T;
const gosi = json<GosiFile>('public/data/gangnam/gosi.json');
const persona = PersonaRulesFileSchema.parse(json('public/data/persona-rules.json'));
const pc: ProsCons = { good: [], short: [], rules: [], undetermined: [], noBudget: false };
const NONE = { areaRegs: { adjusted: false, speculation: false }, redevelopment: null };

describe('P59 3-G6 동마다 고시 근거 링크', () => {
  it('14개 동 모두: 근거 링크 ⊆ 그 동 고시의 원문 링크, 동 고시가 없으면 규칙 없음', () => {
    expect(GANGNAM_DONGS).toHaveLength(14);
    for (const d of GANGNAM_DONGS) {
      const notices = dongNoticesOf(gosi, d.code);
      const own = new Set(notices.map((n) => n.url).filter(Boolean));
      const rule = orderedRules('first_home', applicableRules(pc, { ...NONE, dongNotices: notices }), persona, (x) => x).find((i) => i.id === 'reg_dong_notice');
      if (!notices.length) expect(rule, d.name).toBeUndefined();
      else for (const s of rule!.sources) expect(own.has(s.url), `${d.name} ${s.url}`).toBe(true);
    }
  });
});

describe('P59 3-D4 H-55 숫자 숨김(MCP purpose_view)', () => {
  let data: LinkCountData;
  beforeAll(async () => {
    data = await readLocalData(ROOT, '2026-11-27');
  }, 60_000);
  it('확인 전 규칙의 문장(my_case)에 숫자가 없다 — 4목적 × 은마·한양7·자료 적은 단지', () => {
    // 자료 적은 단지: 실거래 0건·추정 없음인 오피스텔 하나(강남블루지움)
    for (const id of ['kapt:A13583507', 'aptseq:11680-384', 'OF-1168011300-3c9535e8'])
      for (const p of PURPOSES) {
        const out = getComplex(id, data, {}, p) as { facts_for_ai: FactsForAiOut | null };
        const rules = out.facts_for_ai?.purpose_view?.ordered_rules ?? [];
        for (const r of rules) if (!r.verified) expect(r.my_case ?? '', `${id} ${p} ${r.id}`).not.toMatch(/\d/);
      }
  });
});

describe('P59 3-H 공시지가 자료', () => {
  const f = json<LandPriceFile>('public/data/gangnam/complex-land-price.json');
  const s = json<LandPriceSource>('data-src/land-price/SOURCE.json');
  it('D217 대표 필지 자료가 2026 전에 끝나는 단지 23곳', () => {
    const ended = Object.values(f.complexes).filter((c) => c.rep_pnu && f.parcels[c.rep_pnu]?.length && f.parcels[c.rep_pnu]!.at(-1)!.year < f.source.year_to);
    expect(ended).toHaveLength(23); // 고정 의도: 공시지가 받은 결과(D217) 회귀 값 — HARDCODED_COUNTS.md §6
  });
  it('연도별 거른 행 수: 앞뒤 해 평균에서 10% 넘게 튀는 해 없음(2020 공백 문제 재발 방지)', () => {
    const k = s.files.map((x) => x.rows_kept);
    const odd = k.flatMap((v, i) => (i === 0 || i === k.length - 1 ? [] : Math.abs(v - (k[i - 1]! + k[i + 1]!) / 2) / v > 0.1 ? [s.files[i]!.year] : []));
    expect(odd).toEqual([]);
  });
});

describe('P59 3-I1 금지어 예외 한 곳', () => {
  it('임시 예외 조각은 wording.ts(목록)과 glossaryTerms.ts(원래 문장)에만', () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${e.name}`;
        if (e.isDirectory()) walk(rel);
        else if (/\.(ts|tsx|mjs)$/.test(e.name) && fs.readFileSync(path.join(ROOT, rel), 'utf8').includes('금리가 오를 수 있다고')) hits.push(rel);
      }
    };
    walk('src');
    walk('scripts');
    expect(hits.sort()).toEqual(['src/config/glossaryTerms.ts', 'src/lib/wording.ts']);
  });
});

describe('P59 3-E4 경매', () => {
  it('경매 사이트를 부르는 코드 없음 — 주소는 안내 카드 링크 글자뿐', () => {
    const t = fs.readFileSync(path.join(ROOT, 'src/data/typeLenses.ts'), 'utf8');
    expect(t).not.toMatch(/fetch\(|axios|XMLHttpRequest/);
    for (const f of ['src/components/conditions/TypeLensSection.tsx'])
      if (fs.existsSync(path.join(ROOT, f))) expect(fs.readFileSync(path.join(ROOT, f), 'utf8')).not.toMatch(/fetch\([^)]*courtauction/);
  });
});
