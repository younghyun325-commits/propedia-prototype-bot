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
import { unzipSync } from 'fflate';
import iconv from 'iconv-lite';
import { downloadFileData, downloadStandard } from '../education/fetch';
import { csvRows } from './compute';
import { LIFE_EXTRA_SOURCES, LIFE_RAW_DIR, LIFE_SOURCES, type LifeRawFile, type LifeSourceKey } from './sources';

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
  const only = new Set<LifeSourceKey>(i >= 0 ? (argv[i + 1] ?? '').split(',').map((x) => x.trim() as LifeSourceKey) : ([...Object.keys(LIFE_SOURCES), 'bus_kr', 'hospital_kr'] as LifeSourceKey[]));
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
  // DS5-5 B(D506) 서울 밖(성남 등) 시설 — 키 없는 파일. 강남구 둘레 상자 안·서울 밖 행만 남겨 원자료로 둔다(경계 2km 거르기는 build:life-near)
  for (const k of ['bus_kr', 'hospital_kr'] as const) {
    if (!(only as Set<string>).has(k)) continue;
    const s = LIFE_EXTRA_SOURCES[k];
    const r = await downloadFileData(s.dataset_id, s.url);
    let text: string;
    if (k === 'hospital_kr') {
      const files = unzipSync(new Uint8Array(r.bytes));
      // 압축 안 파일 이름은 cp949라 글자가 깨질 수 있어 번호 '1.'(병원정보서비스)로 고른다
      const name = Object.keys(files).find((n) => n.startsWith('1.'));
      if (!name) throw new Error('병원 압축에 병원정보 파일이 없어요');
      text = iconv.decode(Buffer.from(files[name]!), 'cp949');
    } else text = iconv.decode(r.bytes, 'cp949');
    const all = csvRows(text);
    const lat = (x: Record<string, string>) => Number(k === 'bus_kr' ? x['위도'] : x['좌표(Y)']);
    const lon = (x: Record<string, string>) => Number(k === 'bus_kr' ? x['경도'] : x['좌표(X)']);
    const seoul = (x: Record<string, string>) => (k === 'bus_kr' ? x['도시명'] : x['시도코드명'])?.startsWith('서울');
    const rows = all.filter((x) => !seoul(x) && lat(x) >= KR_BOX.lat0 && lat(x) <= KR_BOX.lat1 && lon(x) >= KR_BOX.lon0 && lon(x) <= KR_BOX.lon1);
    const dir = LIFE_RAW_DIR(ROOT);
    fs.mkdirSync(dir, { recursive: true });
    const out: LifeRawFile = { source: { ...s, license: r.license ?? s.license }, fetched_on: todayKst(), total: all.length, rows };
    fs.writeFileSync(path.join(dir, s.file), JSON.stringify(out));
    console.log(`fetch:life ${k}: ${r.dataNm} 전체 ${all.length}행 → 강남구 둘레·서울 밖 ${rows.length}행 → data-src/raw/life/${s.file} (${r.license ?? s.license})`);
  }
}

/** 서울 밖 시설을 남기는 상자(강남구 + 약 3km — 경계 2km 거르기 전) */
const KR_BOX = { lat0: 37.42, lat1: 37.57, lon0: 126.98, lon1: 127.17 };

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(String(e instanceof Error ? e.message : e));
    process.exit(1);
  });
}
