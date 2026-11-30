/**
 * A03 G `npm run fetch:pubprice` — 공동주택 공시가격(국토교통부 브이월드 `ned/data/getApartHousingPriceAttr`, PNU·기준연도 → 호 단위 행)을
 * 단지 대표 PNU마다 받아 data-src/raw/pubprice/<연도>/<PNU>.json(git 제외)에 저장하고, 평형대별 중앙값·호 수를 data-src/derived/pubprice.json으로 요약한다.
 *
 * **지금은 부르지 않는다.** 2026-11-30 시험(단지 3곳, 각 200)으로 배치가 기술적으로 되는 것은 확인했지만, 브이월드 오픈API 결과를 저장해도 되는지(이용 조건)는
 * 확인 전이고 이 저장소는 브이월드 결과 저장을 따로 승인받아 왔다(P50 필지 경계 — "원칙 5 예외"). 그래서 release-gates.yaml H-67이 confirmed일 때만 호출한다.
 * 그전까지 사실 pub_price.{band}는 unknown(카드는 '준비 중'). 기존 공시지가(토지, complex-land-price.json)와 섞지 않는다(사실 id가 다름).
 * verify·테스트에서 부르지 않는다(순수 부분 aggregatePubPrice는 픽스처로 테스트).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { ROOT, getSecret, maskSecrets, readEnvFile } from '../lib/env';
import { areaBand, officetelBand } from '../../src/engine/areaBand';
import { bandKey } from '../../src/engine/facts/build';
import type { PubPriceFile } from '../../src/engine/facts/build';

export const PUBPRICE_API = 'https://api.vworld.kr/ned/data/getApartHousingPriceAttr';
export const PUBPRICE_GATE = 'H-67';

/** 응답 한 행에서 쓰는 칸(원문 이름) */
export interface PubPriceRow {
  pnu: string;
  stdrYear: string;
  prvuseAr: string;
  pblntfPc: string;
  dongNm?: string;
  hoNm?: string;
}

/** 응답 JSON → 행(모양이 다르면 빈 배열이 아니라 throw) */
export function rowsOf(json: unknown): PubPriceRow[] {
  const f = (json as { apartHousingPrices?: { field?: unknown } })?.apartHousingPrices?.field;
  if (f === undefined) throw new Error('공동주택가격 응답에 apartHousingPrices.field가 없어요');
  return (Array.isArray(f) ? f : [f]) as PubPriceRow[];
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2);
};

/** 호 단위 행 → 평형대(전용면적 기준, 아파트 areaBand · 오피스텔 officetelBand)별 중앙값(원)·호 수. 면적·가격이 숫자가 아닌 행은 뺀다 */
export function aggregatePubPrice(rows: readonly PubPriceRow[], kind: 'apt' | 'officetel'): Record<string, { median_won: number; units: number }> {
  const by = new Map<string, number[]>();
  for (const r of rows) {
    const a = Number(r.prvuseAr);
    const p = Number(r.pblntfPc);
    if (!Number.isFinite(a) || a <= 0 || !Number.isFinite(p) || p <= 0) continue;
    const k = bandKey(kind === 'apt' ? areaBand(a) : officetelBand(a));
    by.set(k, [...(by.get(k) ?? []), p]);
  }
  return Object.fromEntries([...by].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, { median_won: median(v), units: v.length }]));
}

function gateConfirmed(): boolean {
  const gates = YAML.parse(fs.readFileSync(path.join(ROOT, 'data-src', 'release-gates.yaml'), 'utf8')) as { id: string; status: string }[];
  return gates.find((g) => g.id === PUBPRICE_GATE)?.status === 'confirmed';
}

async function main(): Promise<void> {
  if (!gateConfirmed()) {
    console.log(`fetch:pubprice: ${PUBPRICE_GATE}(브이월드 공동주택가격 결과 저장 허용 확인)이 confirmed가 아니라 호출하지 않았어요. 사실 pub_price는 unknown 그대로예요.`);
    return;
  }
  const key = getSecret('VWORLD_API_KEY');
  const domain = (process.env.VWORLD_DOMAIN ?? readEnvFile().VWORLD_DOMAIN ?? '').trim();
  if (!key) {
    console.log('fetch:pubprice: VWORLD_API_KEY가 없어 호출하지 않았어요.');
    return;
  }
  const year = Number(process.argv.find((a) => a.startsWith('--year='))?.slice(7) ?? new Date().getFullYear());
  const master = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json'), 'utf8')) as {
    complexes: { cx_id: string; type: 'apt' | 'officetel'; pnu_list: string[]; retired?: true }[];
  };
  const dir = path.join(ROOT, 'data-src', 'raw', 'pubprice', String(year));
  fs.mkdirSync(dir, { recursive: true });
  const out: PubPriceFile = { base_year: year, source: '국토교통부 공동주택가격(브이월드 getApartHousingPriceAttr)', as_of: `${year}-01-01`, complexes: {} };
  let calls = 0;
  for (const c of master.complexes) {
    if (c.retired) continue;
    const rows: PubPriceRow[] = [];
    for (const pnu of c.pnu_list) {
      const file = path.join(dir, `${pnu}.json`);
      if (!fs.existsSync(file)) {
        const all: PubPriceRow[] = [];
        for (let page = 1; page <= 200; page++) {
          const u = `${PUBPRICE_API}?key=${encodeURIComponent(key)}&domain=${encodeURIComponent(domain ?? '')}&pnu=${pnu}&stdrYear=${year}&format=json&numOfRows=1000&pageNo=${page}`;
          const r = await fetch(u);
          calls++;
          const text = await r.text();
          let got: PubPriceRow[];
          try {
            got = rowsOf(JSON.parse(text));
          } catch (e) {
            console.log(`  ${pnu} p${page}: ${maskSecrets(String(e), [key, domain]).slice(0, 100)}`);
            break;
          }
          all.push(...got);
          if (got.length < 1000) break;
          await new Promise((res) => setTimeout(res, 300));
        }
        fs.writeFileSync(file, JSON.stringify(all));
      }
      rows.push(...(JSON.parse(fs.readFileSync(file, 'utf8')) as PubPriceRow[]));
    }
    const agg = aggregatePubPrice(rows, c.type);
    if (Object.keys(agg).length) out.complexes[c.cx_id] = agg;
  }
  fs.writeFileSync(path.join(ROOT, 'data-src', 'derived', 'pubprice.json'), `${JSON.stringify(out, null, 1)}\n`);
  console.log(`fetch:pubprice: 단지 ${Object.keys(out.complexes).length}곳 · 호출 ${calls}회`);
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) void main();
