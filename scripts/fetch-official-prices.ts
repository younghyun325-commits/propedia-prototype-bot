/**
 * 공동주택 공시가격(2026년, 강남구)
 *   npm run fetch:official                 data-src/manual/*.csv(사람이 내려받은 공동주택가격 파일)을 읽는다
 *   npm run fetch:official -- --probe      브이월드 API(getApartHousingPriceAttr)를 1개 단지로 시험하고
 *                                          강남구 전체 호출 수를 추정한다(도메인 값은 추측해 보내지 않는다)
 *
 * 결과: data-src/derived/official-apt-prices-2026.json, official-apt-summary.json
 * 입력 파일이 없으면 아무것도 바꾸지 않고 안내만 한다(종료 코드 0, fetch:gangnam이 이어서 돈다).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getSecret } from './lib/env';
import { fetchJson } from './lib/http';
import { parseOfficialCsv, summarizeOfficial } from './gangnam/official';
import { P, derivedFile, readJsonIfExists, relPath, writeJsonAtomic } from './gangnam/common';
import type { ComplexIndexFile } from './match-complexes';
import type { ComplexesKaptFile } from './fetch-complexes';

export const OFFICIAL_UNITS = derivedFile('official-apt-prices-2026.json');
export const OFFICIAL_SUMMARY = derivedFile('official-apt-summary.json');
export const STD_YEAR = 2026;
const PRICE_API = 'https://api.vworld.kr/ned/data/getApartHousingPriceAttr';

async function probe() {
  const key = getSecret('VWORLD_API_KEY');
  if (!key) {
    console.error('VWORLD_API_KEY가 없어요');
    process.exit(1);
  }
  const kapt = readJsonIfExists<ComplexesKaptFile>(derivedFile('complexes-kapt.json'));
  const sample = kapt?.complexes.find((c) => c.pnu) ?? null;
  const pnu = sample?.pnu ?? '1168010100107950041';
  const url = `${PRICE_API}?key=${encodeURIComponent(key)}&pnu=${pnu}&stdrYear=${STD_YEAR}&format=json&numOfRows=100&pageNo=1`;
  const json = (await fetchJson(url, {
    label: '공동주택가격속성조회 시험',
    secrets: [key],
  })) as Record<string, unknown>;
  const body = (json.apartHousingPrices ?? json) as Record<string, unknown>;
  console.log(
    `시험 PNU ${pnu}: resultCode ${String(body.resultCode ?? '?')} ${String(body.resultMsg ?? '')}`,
  );
  const total = Number(body.totalCount ?? NaN);
  if (Number.isFinite(total) && kapt) {
    const households = kapt.complexes.reduce((s, c) => s + (c.households ?? 0), 0);
    console.log(
      `이 단지 호 수 ${total}. 강남구 세대수 합 ${households} → 100건씩이면 약 ${Math.ceil(households / 100) + kapt.complexes.length}회`,
    );
  } else {
    console.log(
      'API로 진행할 수 없어요. data-src/manual/에 공동주택가격 파일(서울 CSV)을 두고 npm run fetch:official을 실행하세요',
    );
  }
}

async function main() {
  if (process.argv.includes('--probe')) return probe();
  const files = fs.existsSync(P.manual)
    ? fs
        .readdirSync(P.manual)
        .filter((f) => /\.csv$/i.test(f))
        .map((f) => path.join(P.manual, f))
    : [];
  if (!files.length) {
    console.warn(
      `공시가격: ${relPath(P.manual)}/에 CSV가 없어 건너뜁니다. ` +
        '브이월드 API는 키가 거절돼(INCORRECT_KEY) 쓰지 않았어요. HUMAN_TODO.md "공시가격 수집 방식" 참고',
    );
    return;
  }
  const index = readJsonIfExists<ComplexIndexFile>(derivedFile('complex-index.json'));
  const pnuToComplex = new Map<string, string>();
  for (const c of index?.complexes ?? []) for (const p of c.pnus) pnuToComplex.set(p, c.complex_id);
  const units = [];
  let skipped = 0;
  for (const f of files) {
    const buf = fs.readFileSync(f);
    // 공공 CSV는 CP949(EUC-KR)인 경우가 많다. UTF-8로 읽어 깨지면 EUC-KR로 다시 읽는다.
    let text = new TextDecoder('utf-8').decode(buf);
    if (text.includes('�')) text = new TextDecoder('euc-kr').decode(buf);
    const r = parseOfficialCsv(text, pnuToComplex);
    if (r.missingColumns.length) {
      console.error(
        `${relPath(f)}: 필요한 열을 찾지 못했어요: ${r.missingColumns.join(', ')}. scripts/gangnam/official.ts COLUMN_CANDIDATES를 파일 열 이름에 맞게 고치세요`,
      );
      process.exit(1);
    }
    units.push(...r.units.filter((u) => u.year === STD_YEAR));
    skipped += r.skipped;
  }
  const now = new Date().toISOString();
  const sources = [
    { title: '공동주택가격(수동 내려받기 파일)', url: 'https://www.vworld.kr', fetched_at: now },
  ];
  const summary = summarizeOfficial(units);
  writeJsonAtomic([
    {
      file: OFFICIAL_UNITS,
      data: { generated_at: now, sources, std_year: STD_YEAR, skipped, units },
    },
    {
      file: OFFICIAL_SUMMARY,
      data: { generated_at: now, sources, std_year: STD_YEAR, rows: summary },
      pretty: true,
    },
  ]);
  const linked = units.filter((u) => u.complex_id).length;
  const complexes = new Set(units.map((u) => u.complex_id).filter(Boolean)).size;
  console.log(
    `공시가격 ${units.length}호 (단지 연결 ${linked}호, 단지 ${complexes}개, 값 오류 ${skipped}행) → ${relPath(OFFICIAL_UNITS)}`,
  );
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
