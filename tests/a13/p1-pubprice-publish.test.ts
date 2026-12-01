/** P1-4(A13) 공시가격 공개 규칙(H-67): 저장소에 올라간 공시가격 자료 전체에 ① 단위 값(㎡당·평당) 칸 없음 ② 5호 미만 묶음은 값 숨김 ③ 중앙값만. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..', '..');
/** 공시가격 칸 중 단위 값(관리비 fee_per_m2 같은 다른 칸은 대상 아님) */
const UNIT_KEY = /"(pub|pubprice|official)[^"]*(per_m2|per_py|per_pyeong|m2|pyeong|unit)[^"]*"\s*:/i;
const PUB_FACT_ID = /"id":"pub_price\.([^"]+)"/g;
const SPREAD_KEY = /"(min|max|mean|avg|p10|p25|p75|p90)(_won)?"\s*:/;

/** 공개 폴더에서 공시가격 사실이 든 파일(사실 파일 전부·마스터)과 수집 요약 */
function pubpriceFiles(): string[] {
  const out = [path.join(ROOT, 'data-src', 'derived', 'pubprice.json'), path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json')];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) walk(f);
      else if (/pubprice/i.test(e.name)) out.push(f);
    }
  };
  walk(path.join(ROOT, 'public', 'data'));
  const facts = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-facts');
  if (fs.existsSync(facts)) for (const f of fs.readdirSync(facts)) out.push(path.join(facts, f));
  return out.filter((f) => fs.existsSync(f));
}

describe('공시가격 공개 규칙', () => {
  const files = pubpriceFiles();
  it('읽을 파일이 있다(요약 + 마스터 + 사실 파일)', () => expect(files.length).toBeGreaterThan(100));
  it('① 단위 값 칸(㎡당·평당) 없음', () => {
    for (const f of files) {
      const t = fs.readFileSync(f, 'utf8');
      expect(t, path.relative(ROOT, f)).not.toMatch(UNIT_KEY);
      // 공시가격 사실 id는 평형대 묶음과 기준연도뿐(단위 값 사실 없음)
      for (const m of t.matchAll(PUB_FACT_ID)) expect(m[1], path.relative(ROOT, f)).toMatch(/^(10|20|30|40p|year)$/);
    }
  });
  it('② 5호 미만은 값 숨김 · ③ 중앙값만(요약 파일)', () => {
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-src', 'derived', 'pubprice.json'), 'utf8')) as { complexes: Record<string, Record<string, Record<string, unknown>>> };
    let hidden = 0;
    for (const bands of Object.values(j.complexes))
      for (const v of Object.values(bands)) {
        expect(Object.keys(v).sort()).toEqual(['median_won', 'units']);
        if ((v.units as number) < 5) {
          expect(v.median_won).toBeNull();
          hidden += 1;
        }
      }
    expect(hidden).toBeGreaterThan(0);
    expect(fs.readFileSync(path.join(ROOT, 'data-src', 'derived', 'pubprice.json'), 'utf8')).not.toMatch(SPREAD_KEY);
  });
  it('② 사실 파일의 pub_price 사실도 5호 미만이면 값 null', () => {
    const facts = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-facts');
    let seen = 0;
    for (const f of fs.readdirSync(facts)) {
      const t = fs.readFileSync(path.join(facts, f), 'utf8');
      if (!t.includes('pub_price.')) continue;
      const j = JSON.parse(t) as { facts?: { id: string; value: unknown; n?: number }[] };
      for (const x of j.facts ?? []) {
        if (!x.id.startsWith('pub_price.') || x.id === 'pub_price.year') continue;
        seen += 1;
        if ((x.n ?? 0) < 5) expect(x.value, `${f} ${x.id}`).toBeNull();
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});
