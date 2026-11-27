/**
 * P58 `npm run fetch:land-price` — 서울 열린데이터광장 OA-1180 '서울시 개별공시지가 정보' 연도별 파일(zip·CSV)을 **사람이 한 번** 받는다(D207, 원칙 5 예외, 관문 H-60).
 * verify·build·CI에서 돌지 않는다(package.json predev·prebuild·verify 단계에 없음 — tests/p58-land-price-scripts가 확인).
 *
 *  1. 데이터셋 페이지에서 연도별 파일 목록(파일 이름 · 내려받기 번호)과 이용허락범위 글을 읽는다(그 글을 SOURCE.json license에 그대로)
 *  2. 파일마다 내려받기(인증키 없음, 같은 페이지의 '파일내려받기'와 같은 요청, 요청 간격 300ms·3번 재시도) → data-src/raw/land-price/(git 제외, 끝나면 지워도 됨)
 *  3. zip 안 CSV(CP949)를 읽어 강남구 · 이 앱 단지 필지(PNU)만 남김(scripts/landPrice/compute.ts)
 *  4. data-src/land-price/parcels.json + SOURCE.json(받은 시각·연도·행 수·sha256·이용 조건, verified false로 새로 씀) — 임시 파일 → 검증 → 교체
 *
 * 옵션: `--cache`(이미 받은 zip이 있으면 다시 받지 않음), `--years=2016-2026`(일부 연도만, 시험용).
 * 이용 조건 글을 찾지 못하거나 '제한 없음'이 아니면 아무것도 쓰지 않고 멈춘다(지시 6-4).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import iconv from 'iconv-lite';
import { unzipSync } from 'fflate';
import { commitOutputs } from './lib/atomic';
import { sleep } from './lib/http';
import { LAND_PRICE_DATASET, LandPriceParcelsSchema, LandPriceSourceSchema, type LandPriceSource } from '../src/data/landPrice';
import { countPoints, mergeYears, parseYearCsv, prettyText, targetPnus, jsonText, type ParsedYear } from './landPrice/compute';
import { landPricePaths, readComplexPnuInput } from './landPrice/io';

const DOWNLOAD_URL = 'https://datafile.seoul.go.kr/bigfile/iot/inf/nio_download.do?&useCache=false';
const UA = 'Mozilla/5.0 (propedia data script)';

export interface YearFile {
  year: number;
  fileName: string;
  seq: string;
}

/** 페이지 HTML → 연도 파일 목록(title="공시지가_YYYY년.zip" … downloadFile('NN')) */
export function parseFileList(html: string): YearFile[] {
  const out = new Map<number, YearFile>();
  const re = /downloadFile\('(\d+)'\);?"?\s*title="(공시지가_(\d{4})년\.zip)"|title="(공시지가_(\d{4})년\.zip)"[^>]*onclick="javascript:downloadFile\('(\d+)'\)/g;
  for (const m of html.matchAll(re)) {
    const seq = m[1] ?? m[6]!;
    const fileName = m[2] ?? m[4]!;
    const year = Number(m[3] ?? m[5]);
    if (!out.has(year)) out.set(year, { year, fileName, seq });
  }
  return [...out.values()].sort((a, b) => a.year - b.year);
}

/** 페이지 HTML → '이용허락범위' 글(태그를 지운 글에서 "이용허락범위 …" 한 줄) */
export function parseLicense(html: string): string | null {
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  const m = text.match(/이용허락범위\s*(?:-->)?\s*(이용허락범위\s*[^\s]+\s*[^\s]+)/);
  return m ? m[1]!.trim() : null;
}

async function getWithRetry(label: string, fn: () => Promise<Response>, check: (r: Response, b: Uint8Array) => string | null): Promise<Uint8Array> {
  let last = '';
  for (let i = 0; i < 3; i++) {
    if (i) await sleep(2000 * i);
    await sleep(300);
    try {
      const r = await fn();
      const b = new Uint8Array(await r.arrayBuffer());
      const why = check(r, b);
      if (!why) return b;
      last = why;
    } catch (e) {
      last = e instanceof Error ? e.message : String(e);
    }
  }
  throw new Error(`${label}: ${last}`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const useCache = args.includes('--cache');
  const yearsArg = args.find((a) => a.startsWith('--years='))?.slice(8);
  const [yFrom, yTo] = yearsArg ? yearsArg.split('-').map(Number) : [0, 9999];
  const p = landPricePaths();
  let fetchedAt = new Date().toISOString();
  // --cache로 이미 받은 zip을 쓰면 받은 시각은 그 파일들을 내려받은 시각(가장 이른 파일 시각)
  const cachedTimes: number[] = [];

  const html = new TextDecoder('utf-8').decode(
    await getWithRetry('데이터셋 페이지', () => fetch(LAND_PRICE_DATASET.page_url, { headers: { 'user-agent': UA } }), (r) => (r.ok ? null : `HTTP ${r.status}`)),
  );
  const license = parseLicense(html);
  if (!license) throw new Error('데이터셋 페이지에서 이용허락범위 글을 찾지 못했어요 — 아무것도 쓰지 않아요');
  if (!license.includes('제한 없음')) throw new Error(`이용허락범위가 "${license}"예요 — 저장·재배포 조건을 사람이 확인해야 해서 멈춰요(지시 6-4)`);
  const list = parseFileList(html).filter((f) => f.year >= yFrom! && f.year <= yTo!);
  if (!list.length) throw new Error('페이지에서 연도 파일 목록을 찾지 못했어요');
  console.log(`fetch:land-price: ${LAND_PRICE_DATASET.id} 연도 파일 ${list.length}개(${list[0]!.year}~${list.at(-1)!.year}) · 이용 조건 "${license}"`);

  const targets = targetPnus(readComplexPnuInput());
  fs.mkdirSync(p.raw, { recursive: true });
  const years: ParsedYear[] = [];
  const files: LandPriceSource['files'] = [];
  for (const f of list) {
    const zipPath = path.join(p.raw, f.fileName);
    let buf: Uint8Array;
    if (useCache && fs.existsSync(zipPath)) {
      buf = new Uint8Array(fs.readFileSync(zipPath));
      cachedTimes.push(fs.statSync(zipPath).mtimeMs);
    } else {
      buf = await getWithRetry(
        f.fileName,
        () =>
          fetch(DOWNLOAD_URL, {
            method: 'POST',
            headers: { 'user-agent': UA, referer: LAND_PRICE_DATASET.page_url, 'content-type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ infId: LAND_PRICE_DATASET.id, seq: f.seq, infSeq: '3', seqNo: '' }).toString(),
          }),
        (r, b) => (!r.ok ? `HTTP ${r.status}` : b[0] !== 0x50 || b[1] !== 0x4b ? 'zip 파일이 아니에요' : null),
      );
      fs.writeFileSync(zipPath, buf);
    }
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    const entries = unzipSync(buf, { filter: (e) => /\.csv$/i.test(e.name) });
    const names = Object.keys(entries);
    if (names.length !== 1) throw new Error(`${f.fileName}: 안에 CSV가 ${names.length}개예요`);
    const text = iconv.decode(Buffer.from(entries[names[0]!]!), 'cp949');
    const y = parseYearCsv(text, f.year, targets);
    if (y.problems.length) throw new Error(`${f.fileName}: 문제 ${y.problems.length}건\n- ${y.problems.slice(0, 10).join('\n- ')}`);
    // 맞는 필지가 0이면 파일 모양이 바뀐 것(2020년 파일의 토지코드 뒤 공백처럼) — 그대로 쓰지 않는다
    if (!y.kept.length) throw new Error(`${f.fileName}: 이 앱 단지 필지가 하나도 맞지 않아요(파일 모양 확인) — 아무것도 쓰지 않아요`);
    years.push(y);
    files.push({ year: f.year, file_name: f.fileName, bytes: buf.length, sha256, rows_raw: y.rowsRaw, rows_kept: y.kept.length });
    console.log(`  ${f.year}: 원본 ${y.rowsRaw.toLocaleString('ko-KR')}행 → 단지 필지 ${y.kept.length}행 · ${(buf.length / 1048576).toFixed(1)}MB`);
  }
  if (cachedTimes.length) fetchedAt = new Date(Math.min(...cachedTimes)).toISOString();
  const { parcels, dropped } = mergeYears(years);
  const filtered = countPoints(parcels);
  const ys = Object.values(parcels).flat().map((x) => x.year);
  const source: LandPriceSource = {
    dataset_id: LAND_PRICE_DATASET.id,
    title: LAND_PRICE_DATASET.title,
    publisher: LAND_PRICE_DATASET.publisher,
    page_url: LAND_PRICE_DATASET.page_url,
    license,
    fetched_at: fetchedAt,
    year_from: Math.min(...ys),
    year_to: Math.max(...ys),
    rows_raw_total: files.reduce((a, x) => a + x.rows_raw, 0),
    rows_filtered: filtered,
    rows_duplicate_dropped: dropped,
    target_pnus: targets.size,
    files,
    // 새로 받으면 확인 기록은 처음부터(H-60)
    verified: false,
    checked_on: null,
    checked_by: null,
  };
  const parcelsFile = { dataset_id: LAND_PRICE_DATASET.id, fetched_at: fetchedAt, parcels };
  commitOutputs(
    [
      { file: p.source, content: prettyText(source) },
      { file: p.parcels, content: jsonText(parcelsFile) },
    ],
    () => [
      ...(LandPriceSourceSchema.safeParse(source).success ? [] : ['SOURCE.json 형식']),
      ...(LandPriceParcelsSchema.safeParse(parcelsFile).success ? [] : ['parcels.json 형식']),
    ],
  );
  console.log(
    `fetch:land-price: 원본 ${source.rows_raw_total.toLocaleString('ko-KR')}행 → 거른 ${filtered.toLocaleString('ko-KR')}행(필지 ${Object.keys(parcels).length}/${targets.size}, 같은 연도 두 줄 ${dropped}) → data-src/land-price/. 다음: npm run build:land-price`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href)
  main().catch((e: unknown) => {
    console.error(`fetch:land-price 실패: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  });
