/**
 * P18 B-2 서울시 학원 교습소정보(1순위, 서울 열린데이터광장 OA-23036, OpenAPI 서비스 aiNeisAcademy) 받기
 *   npm run fetch:academies-seoul   (SEOUL_OPEN_DATA_KEY가 없으면 건너뜀)
 *
 * 운영 중(REG_STTS_NM '개원')인 학원·교습소만 남긴다. 좌표는 원자료 X·Y(UTM-K) → WGS84(scripts/lib/utmk.ts, 중개업소 자료에서
 * GIS 건물 중심점과 대조해 확인한 같은 좌표계). 원자료에 지번 필드가 없어(도로명 주소만) P17 규칙의 '지번 → PNU → GIS 중심점'
 * 대체는 할 수 없다. 좌표가 없는 곳은 위치를 붙이지 않은 곳으로 센다.
 * 결과: data-src/manual/education-raw/academies-seoul.json(gitignore). build:education이 1순위로 바꿀지 정한다(80% 규칙).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getSecret } from '../lib/env';
import { fetchText } from '../lib/http';
import { seoulFetchAll } from '../lib/seoulOpenApi';
import { utmkToWgs84 } from '../lib/utmk';
import { termsFromPage } from '../brokers/fetch';
import { EDU_RAW_DIR } from './fetch';

export const SEOUL_ACADEMY_SOURCE = {
  id: 'OA-23036',
  service: 'aiNeisAcademy',
  title: '서울시 학원 교습소정보(서울 열린데이터광장 OA-23036)',
  url: 'https://data.seoul.go.kr/dataList/OA-23036/S/1/datasetView.do',
};
export const SEOUL_ACADEMIES_PATH = path.join(EDU_RAW_DIR, 'academies-seoul.json');

export interface SeoulAcademy {
  id: string;
  name: string;
  /** 학원 | 교습소 */
  kind: string;
  field: string;
  bjd_code: string | null;
  lon: number | null;
  lat: number | null;
}

const s = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());

/** 원자료 → 운영 중인 곳만(개원). 제외 건수 */
export function parseSeoulAcademies(rows: readonly Record<string, unknown>[]): {
  items: SeoulAcademy[];
  closed: Record<string, number>;
} {
  const items: SeoulAcademy[] = [];
  const closed: Record<string, number> = {};
  for (const r of rows) {
    const st = s(r.REG_STTS_NM);
    if (st !== '개원') {
      closed[st || '(빈 값)'] = (closed[st || '(빈 값)'] ?? 0) + 1;
      continue;
    }
    const at = utmkToWgs84(r.X, r.Y);
    items.push({
      id: s(r.PEI_DSGN_NO),
      name: s(r.PEI_NM),
      kind: s(r.PEI_TRNG_NM),
      field: s(r.FLD_NM),
      bjd_code: /^\d{10}$/.test(s(r.STDG_CD)) ? s(r.STDG_CD) : null,
      lon: at?.lon ?? null,
      lat: at?.lat ?? null,
    });
  }
  return { items, closed };
}

async function main() {
  const key = getSecret('SEOUL_OPEN_DATA_KEY');
  if (!key) {
    console.log('SEOUL_OPEN_DATA_KEY가 없어 서울시 학원 교습소정보를 건너뛰어요(2순위 유지).');
    return;
  }
  const page = await fetchText(SEOUL_ACADEMY_SOURCE.url, { label: 'OA-23036 설명 페이지', secrets: [] });
  const terms = termsFromPage(page);
  const { total, rows } = await seoulFetchAll(SEOUL_ACADEMY_SOURCE.service, key, (g, t) =>
    process.stdout.write(`\r  ${g}/${t}`),
  );
  process.stdout.write('\n');
  const fields = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  console.log(`이용 조건: ${terms ?? '확인 못함'} · 필드 ${fields.length}개: ${fields.join(', ')}`);
  const { items, closed } = parseSeoulAcademies(rows);
  const gn = items.filter((a) => a.bjd_code?.startsWith('11680'));
  const gnXY = gn.filter((a) => a.lat !== null).length;
  console.log(
    `서울 ${total}건 → 운영 중 ${items.length}(제외 ${JSON.stringify(closed)}) · 강남구 ${gn.length}곳, 좌표 있음 ${gnXY}(${((gnXY / Math.max(1, gn.length)) * 100).toFixed(1)}%)`,
  );
  if (gn.length < 1000) throw new Error(`강남구 학원이 ${gn.length}곳뿐이에요`);
  const tmp = SEOUL_ACADEMIES_PATH + '.tmp';
  fs.writeFileSync(
    tmp,
    JSON.stringify({
      fetched_at: new Date().toISOString(),
      source: SEOUL_ACADEMY_SOURCE,
      terms,
      fields,
      total_seoul: total,
      closed,
      items,
    }),
  );
  fs.renameSync(tmp, SEOUL_ACADEMIES_PATH);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
