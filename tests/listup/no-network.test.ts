/** A04 엔진(src/engine/listup)은 네트워크·시계·파일을 쓰지 않는다 — 글자 검사 + 강남구 전체를 돌리는 동안 fetch를 부르지 않음 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadListupData } from '../../scripts/listup/loadData';
import { buildContext } from '../../src/engine/listup/context';
import { hardFilter, pricePlan } from '../../src/engine/listup/hardFilter';
import { softJudge } from '../../src/engine/listup/softJudge';
import { ROOT, TODAY } from './helpers';

const DIR = path.join(ROOT, 'src', 'engine', 'listup');
const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

describe('A04 엔진 네트워크 없음', () => {
  afterEach(() => vi.restoreAllMocks());
  it('글자 검사: fetch·XMLHttpRequest·Date·node: 모듈·import.meta 없음', () => {
    for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.ts'))) {
      const t = strip(fs.readFileSync(path.join(DIR, f), 'utf8'));
      expect(t, f).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|\bnew Date\b|Date\.now|from 'node:|import\.meta/);
    }
  });
  it('강남구 전체를 판정하는 동안 fetch 0번', () => {
    const spy = vi.spyOn(globalThis, 'fetch');
    const data = loadListupData(ROOT);
    const ctx = buildContext({ fields: {}, money: { lowMan: 100_000, highMan: 200_000, ownMoneyMan: 100_000, loan: true, unverified: true } }, data, { today: TODAY });
    for (const cx of data.master.complexes) {
      const plan = pricePlan(cx, ctx);
      hardFilter(cx, ctx, plan, softJudge(cx, ctx, plan).conds);
    }
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('A04 점수·순위 칸 없음(src/engine/listup — tests/pivot/no-score 범위 안)', () => {
  it('식별자에 score·rank 없음', () => {
    for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.ts'))) expect(strip(fs.readFileSync(path.join(DIR, f), 'utf8')), f).not.toMatch(/score|rank/i);
  });
});
