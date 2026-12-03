/**
 * DS5-3 B `npm run fetch:life` — 단지 주변 생활 시설 원자료를 받아 data-src/raw/life/(git 밖)에 그대로 둔다. 결과 계산은 build:life-near(네트워크 없음).
 *
 * 받는 것(모두 공공 자료 · 결과 저장을 막는 이용 조건 없음 — D482):
 *  1. 버스 정류장 — 서울 열린데이터광장 '서울시 버스정류소 위치정보'(OA-15067, OpenAPI busStopLocationXyInfo, 서울 전체, 경위도)  → bus_stops.json
 *  2. 대형마트 — 서울 열린데이터광장 '서울시 대규모점포 인허가 정보'(OpenAPI LOCALDATA_082501, 서울 전체, 영업 상태 포함) → large_stores.json
 *  3. 병원 — 서울 열린데이터광장 '서울시 병원 인허가 정보'(OpenAPI LOCALDATA_010101, 서울 전체, 영업 상태 포함) → hospitals.json
 *  4. 공원 — 공공데이터포털 '전국도시공원정보표준데이터'(15012890, 키 없는 파일 내려받기, 전국) → parks.json
 * 1~3은 키 SEOUL_OPEN_DATA_KEY(.env.local, 값은 출력하지 않음). 키가 없으면 그 자료만 건너뛰고 키 받는 곳을 출력한다(화면은 '확인 불가 ?').
 * 서울 밖(성남 등) 대형마트·병원·정류장은 이 자료에 없다(D482 — 공원만 전국 자료).
 * `-- --only bus,mart,hospital,park`로 골라 받기.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, getSecret } from '../lib/env';
import { seoulFetchAll } from '../lib/seoulOpenApi';
import { downloadStandard } from '../education/fetch';
import { LIFE_RAW_DIR, LIFE_SOURCES, type LifeRawFile, type LifeSourceKey } from './sources';

function todayKst(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

function write(key: LifeSourceKey, rows: Record<string, unknown>[], license: string | null) {
  const s = LIFE_SOURCES[key];
  const out: LifeRawFile = { source: { ...s, license: license ?? s.license }, fetched_on: todayKst(), total: rows.length, rows };
  const dir = LIFE_RAW_DIR(ROOT);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(dir, `${s.file}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(out));
  fs.renameSync(tmp, path.join(dir, s.file));
  console.log(`fetch:life ${key}: ${rows.length}건 → data-src/raw/life/${s.file}`);
}

export async function main(argv: readonly string[]) {
  const i = argv.indexOf('--only');
  const only = new Set<LifeSourceKey>(i >= 0 ? (argv[i + 1] ?? '').split(',').map((x) => x.trim() as LifeSourceKey) : (Object.keys(LIFE_SOURCES) as LifeSourceKey[]));
  const key = getSecret('SEOUL_OPEN_DATA_KEY');
  for (const k of ['bus', 'mart', 'hospital'] as const) {
    if (!only.has(k)) continue;
    const s = LIFE_SOURCES[k];
    if (!key) {
      console.log(`fetch:life ${k}: SEOUL_OPEN_DATA_KEY가 없어 건너뛰어요. 키 받는 곳: 서울 열린데이터광장 → 로그인 → 마이페이지 → 인증키 신청`);
      continue;
    }
    const { rows } = await seoulFetchAll(s.service!, key, (got, total) => {
      if (got % 5000 === 0 || got === total) console.log(`  ${k} ${got}/${total}`);
    });
    write(k, rows, null);
  }
  if (only.has('park')) {
    const s = LIFE_SOURCES.park;
    const r = await downloadStandard(s.dataset_id, s.url);
    write('park', r.rows, r.license);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(String(e instanceof Error ? e.message : e));
    process.exit(1);
  });
}
