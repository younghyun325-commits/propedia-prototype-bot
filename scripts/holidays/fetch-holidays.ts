/**
 * A03b D-1 `npm run fetch:holidays` — 한국천문연구원 특일 정보(공공데이터포털) 공휴일 조회(getRestDeInfo)로 2026·2027년 1~12월(24건)을 받는다.
 * 원본은 data-src/raw/holidays/<YYYY>-<MM>.json(git 제외) 그대로. 공통 장치 scripts/lib/fetchKit(D292), `--max-calls` 기본 30·상한 30.
 * 주소·변수는 docs/data/HOLIDAY_API.md. 네트워크는 이 명령에서만(verify·테스트는 부르지 않음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getSecret, ROOT } from '../lib/env';
import { classifyDataGoKr, FetchArgsError, parseFetchArgs, runJob, type FetchTask } from '../lib/fetchKit';

export const HOLIDAY_URL = 'https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getRestDeInfo';
export const HOLIDAY_RAW = (root: string) => path.join(root, 'data-src', 'raw', 'holidays');
export const HOLIDAY_YEARS = [2026, 2027] as const;

/** 정상 응답인데 그 달 공휴일이 0개(items가 빈 글 또는 totalCount 0) */
export function holidayEmpty(body: string): boolean {
  return /"items"\s*:\s*""/.test(body) || /"totalCount"\s*:\s*0\b/.test(body);
}

export function holidayTasks(root: string, key: string, years: readonly number[] = HOLIDAY_YEARS): FetchTask[] {
  const out: FetchTask[] = [];
  for (const y of years) {
    for (let m = 1; m <= 12; m++) {
      const mm = String(m).padStart(2, '0');
      out.push({
        key: `${y}-${mm}`,
        url: `${HOLIDAY_URL}?serviceKey=${encodeURIComponent(key)}&solYear=${y}&solMonth=${mm}&numOfRows=50&_type=json`,
        save: (body) => fs.writeFileSync(path.join(HOLIDAY_RAW(root), `${y}-${mm}.json`), body),
      });
    }
  }
  return out;
}

async function main(): Promise<number> {
  let args;
  try {
    args = parseFetchArgs(process.argv, { defaultMaxCalls: 30, capMaxCalls: 30 });
  } catch (e) {
    if (e instanceof FetchArgsError) {
      console.error(`fetch:holidays: ${e.message}`);
      return 1;
    }
    throw e;
  }
  const key = getSecret('DATA_GO_KR_API_KEY');
  if (!key) {
    console.log('fetch:holidays: DATA_GO_KR_API_KEY가 없어 부르지 않았어요.');
    return 0;
  }
  fs.mkdirSync(HOLIDAY_RAW(ROOT), { recursive: true });
  const r = await runJob({
    job: 'holidays',
    dir: HOLIDAY_RAW(ROOT),
    tasks: holidayTasks(ROOT, key),
    args,
    classify: (s, b) => classifyDataGoKr(s, b, holidayEmpty),
    authHint: '특일 정보 활용 신청 승인 여부 확인 필요(공공데이터포털 "한국천문연구원_특일 정보" 활용 신청·DATA_GO_KR_API_KEY).',
    secrets: [key],
  });
  return r.stoppedReason && r.stoppedReason !== 'max_calls' ? 2 : 0;
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  main().then(
    (c) => {
      process.exitCode = c;
    },
    (e) => {
      console.error(`fetch:holidays 실패: ${e instanceof Error ? e.message : String(e)}`);
      process.exitCode = 1;
    },
  );
}
