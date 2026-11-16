/**
 * P18 C-1 중개사무소 원자료 받기
 *   npm run fetch:brokers
 *
 * 출처 순서(data-src/broker-sources.md):
 *   1. 서울 열린데이터광장 '서울시 부동산 중개업소 정보'(OA-23037, OpenAPI 서비스 aiBrkpg, 공공누리 1유형, 일간 갱신).
 *      SEOUL_OPEN_DATA_KEY로 전체를 받고 강남구 행만 남긴다. 받은 실제 필드 목록·상태 값·대표자·좌표 유무를 먼저 출력한다.
 *   2. 1이 안 되면(키 없음·오류) 공공데이터포털 국토교통부 자료 — 데이터 ID를 확인하지 못해 자동으로 부르지 않는다(추측 금지).
 *   3. 둘 다 안 되면 meta.status = 'unavailable'만 남기고 build:brokers는 빈 파일을 만든다(S15 "중개사무소 자료 준비 중").
 * 포털·서울부동산정보광장 웹 화면을 긁지 않는다. 데이터셋 설명 페이지는 이용 조건 문구 확인에만 읽는다.
 * 결과: data-src/manual/brokers-raw/(gitignore) brokers.json·meta.json. 실패하면 기존 파일을 그대로 둔다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getSecret } from '../lib/env';
import { fetchText } from '../lib/http';
import { seoulFetchAll } from '../lib/seoulOpenApi';
import { BROKER_FIELDS, BROKER_SGG } from './parse';

const ROOT = process.cwd();
export const BROKER_RAW_DIR = path.join(ROOT, 'data-src', 'manual', 'brokers-raw');
export const BROKER_SOURCE = {
  id: 'OA-23037',
  service: 'aiBrkpg',
  title: '서울시 부동산 중개업소 정보(서울 열린데이터광장 OA-23037)',
  url: 'https://data.seoul.go.kr/dataList/OA-23037/S/1/datasetView.do',
  api_doc: 'https://data.seoul.go.kr/dataList/openApiView.do?infId=OA-23037&srvType=A',
};

export interface BrokerMeta {
  status: 'ok' | 'unavailable';
  reason: string | null;
  source: typeof BROKER_SOURCE | null;
  terms: string | null;
  fetched_at: string;
  total_seoul: number;
  kept_gangnam: number;
  fields: string[];
  status_values: Record<string, number>;
  has_rep_name: boolean;
  has_coords: boolean;
  disposition_fields: boolean;
}

/** 데이터셋 페이지의 공공누리 유형 문구 */
export function termsFromPage(html: string): string | null {
  const m = /공공누리\s*([1-4])\s*유형\s*:?\s*([^<\n]{0,60})/.exec(html);
  return m ? `공공누리 ${m[1]}유형 ${m[2]!.trim()}`.trim() : null;
}

async function main() {
  fs.mkdirSync(BROKER_RAW_DIR, { recursive: true });
  const key = getSecret('SEOUL_OPEN_DATA_KEY');
  const now = new Date().toISOString();
  const writeMeta = (m: BrokerMeta) =>
    fs.writeFileSync(path.join(BROKER_RAW_DIR, 'meta.json'), JSON.stringify(m, null, 1));
  if (!key) {
    console.log('SEOUL_OPEN_DATA_KEY가 없어 1순위를 건너뛰어요. 2순위(공공데이터포털)는 데이터 ID를 확인하지 못해 부르지 않아요.');
    writeMeta({
      status: 'unavailable',
      reason: '서울 열린데이터광장 키 없음, 공공데이터포털 국토교통부 중개업 자료 ID 미확인',
      source: null,
      terms: null,
      fetched_at: now,
      total_seoul: 0,
      kept_gangnam: 0,
      fields: [],
      status_values: {},
      has_rep_name: false,
      has_coords: false,
      disposition_fields: false,
    });
    return;
  }
  const page = await fetchText(BROKER_SOURCE.url, { label: 'OA-23037 설명 페이지', secrets: [] });
  const terms = termsFromPage(page);
  console.log(`이용 조건: ${terms ?? '확인 못함'}`);
  const { total, rows } = await seoulFetchAll(BROKER_SOURCE.service, key, (got, t) =>
    process.stdout.write(`\r  ${got}/${t}`),
  );
  process.stdout.write('\n');
  const fields = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  console.log(`실제 필드 ${fields.length}개: ${fields.join(', ')}`);
  for (const f of Object.values(BROKER_FIELDS))
    if (!fields.includes(f)) throw new Error(`응답에 필드 ${f}가 없어요(출처 형식이 바뀜)`);
  const gangnam = rows.filter(
    (r) => String(r[BROKER_FIELDS.sgg] ?? '').trim() === BROKER_SGG,
  );
  const statusValues: Record<string, number> = {};
  for (const r of gangnam) {
    const s = String(r[BROKER_FIELDS.status] ?? '').trim() || '(빈 값)';
    statusValues[s] = (statusValues[s] ?? 0) + 1;
  }
  const hasRep = gangnam.some((r) => String(r[BROKER_FIELDS.repName] ?? '').trim() !== '');
  const hasXY = gangnam.some((r) => Number(r[BROKER_FIELDS.x]) > 0);
  const dispo = fields.some((f) => /DSPS|DISP|처분|STOP/i.test(f));
  console.log(
    `서울 ${total}건 → 강남구 ${gangnam.length}건. 상태 ${JSON.stringify(statusValues)} · 대표자 필드 ${hasRep ? '있음(MDT_BSNS_NM)' : '없음'} · 좌표 ${hasXY ? '있음(X·Y, UTM-K)' : '없음'} · 행정처분 기간 필드 ${dispo ? '있음' : '없음'}`,
  );
  if (gangnam.length < 500) throw new Error(`강남구 중개업소가 ${gangnam.length}건뿐이에요(응답 확인 필요)`);
  const tmp = path.join(BROKER_RAW_DIR, 'brokers.json.tmp');
  fs.writeFileSync(tmp, JSON.stringify({ fetched_at: now, total_seoul: total, rows: gangnam }));
  fs.renameSync(tmp, path.join(BROKER_RAW_DIR, 'brokers.json'));
  writeMeta({
    status: 'ok',
    reason: null,
    source: BROKER_SOURCE,
    terms,
    fetched_at: now,
    total_seoul: total,
    kept_gangnam: gangnam.length,
    fields,
    status_values: statusValues,
    has_rep_name: hasRep,
    has_coords: hasXY,
    disposition_fields: dispo,
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
