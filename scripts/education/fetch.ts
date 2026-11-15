/**
 * P17 B-1 교육 시설 원자료 받기
 *   npm run fetch:education
 *
 * 결과: data-src/manual/education-raw/(gitignore) — schools.json·libraries.json·academies.json·zones/(SHP)·zone-link.csv·meta.json
 * 항목별 출처 결정(data-src/education-sources.md):
 *   - 초·중학교: 공공데이터포털 전국초중등학교위치표준데이터(15021148) 표준데이터 내려받기(키 없음). 지도 스냅샷 학교 레이어와 같은 자료지만
 *     스냅샷은 강남구 안만 있어 경계 1.5km 범위를 위해 전국 파일을 받는다.
 *   - 초등학교 통학구역: 한국교육시설안전원_초등학교통학구역(15159265, SHP) + 학교학구도연계정보(15159266, CSV) 파일 내려받기.
 *   - 학원: 서울시 학원 교습소정보(1순위)는 서울 열린데이터광장 키가 필요해 건너뛰고(HUMAN_TODO), 2순위 상가(상권)정보 sdsc2
 *     (DATA_GO_KR_API_KEY, 지도 스냅샷 편의시설 '학원'과 같은 자료)를 강남구 + 이웃 시군구로 받는다.
 *   - 도서관: 공공데이터포털 전국도서관표준데이터(15013109) 표준데이터 내려받기(좌표 포함).
 *   - 어린이집·유치원: 받지 않는다(사유는 meta.json·education-sources.md). 새 키·조건 확인이 필요하다(HUMAN_TODO).
 * 브이월드 지오코더를 부르지 않는다. 사용자 입력은 보내지 않는다(이 스크립트는 공개 자료만 받는다).
 * 받은 파일은 검증이 끝난 뒤에만 바꾼다(실패하면 기존 원자료를 그대로 둔다).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { unzipSync } from 'fflate';
import iconv from 'iconv-lite';
import { getSecret } from '../lib/env';
import { fetchJson, sleep } from '../lib/http';
import {
  ACADEMY_MIDDLE_CODES,
  ACADEMY_SGG,
  licenseFromPage,
  parseAcademies,
  parseLibraries,
  parseSchools,
  parseZoneLinks,
  rightsFromDcat,
} from './parse';

const ROOT = process.cwd();
export const EDU_RAW_DIR = path.join(ROOT, 'data-src', 'manual', 'education-raw');
const UA = { 'User-Agent': 'propedia-data-script', 'X-Requested-With': 'XMLHttpRequest' };

export const DATASETS = {
  schools: {
    pk: '15021148',
    title: '전국초중등학교위치표준데이터(한국교육시설안전원)',
    url: 'https://www.data.go.kr/data/15021148/standard.do',
  },
  libraries: {
    pk: '15013109',
    title: '전국도서관표준데이터',
    url: 'https://www.data.go.kr/data/15013109/standard.do',
  },
  zones: {
    pk: '15159265',
    title: '한국교육시설안전원_초등학교통학구역(SHP)',
    url: 'https://www.data.go.kr/data/15159265/fileData.do',
  },
  zoneLink: {
    pk: '15159266',
    title: '한국교육시설안전원_학교학구도연계정보(CSV)',
    url: 'https://www.data.go.kr/data/15159266/fileData.do',
  },
  academies: {
    pk: '15012005',
    title: '소상공인시장진흥공단_상가(상권)정보(sdsc2 storeListInDong)',
    url: 'https://www.data.go.kr/data/15012005/openapi.do',
  },
} as const;

/** 받지 않는 항목과 사유(2026-11-16 확인) */
export const UNAVAILABLE = {
  daycare: {
    title: '어린이집',
    reason:
      '공공데이터포털 전국어린이집표준데이터(15013108)는 2017~2020년 기준(강남구 2019-03-05)이고 좌표·운영 상태 열이 없어 쓰지 않음. ' +
      '서울시 어린이집 정보(OA-20300)는 공공누리 4유형(상업적 이용금지·변경금지)이라 public에 넣지 않음. ' +
      '어린이집정보공개포털 API는 별도 인증키가 필요함',
  },
  kindergarten: {
    title: '유치원',
    reason:
      '좌표가 있는 공개 표준데이터를 찾지 못함. 유치원알리미 공개 API는 별도 인증키가 필요함. 지도 스냅샷 편의시설에도 유치원 분류가 없음',
  },
  academySeoul: {
    title: '서울시 학원 교습소정보(1순위)',
    reason: '서울 열린데이터광장 인증키가 필요해 건너뜀. 2순위 상가(상권)정보 학원 분류를 씀',
  },
} as const;

type Cookie = string;

/** 페이지 HTML에 이용 조건이 없으면(표준데이터 페이지는 스크립트로 채움) DCAT 메타데이터의 dct:rights */
async function licenseOf(pk: string, html: string): Promise<string | null> {
  const fromPage = licenseFromPage(html);
  if (fromPage) return fromPage;
  const r = await fetch(`https://www.data.go.kr/biz/dcat/metadata/${pk}.do`, {
    headers: { 'User-Agent': UA['User-Agent'] },
  });
  return r.ok ? rightsFromDcat(await r.text()) : null;
}

async function session(pageUrl: string): Promise<{ cookie: Cookie; html: string }> {
  const r = await fetch(pageUrl, { headers: { 'User-Agent': UA['User-Agent'] } });
  if (!r.ok) throw new Error(`${pageUrl} HTTP ${r.status}`);
  const cookie = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
  return { cookie, html: await r.text() };
}

/**
 * 공공데이터포털 표준데이터 내려받기(페이지의 '전체 파일 다운로드'와 같은 경로, 키 없음): 열 목록 → 1만 건씩.
 * 행은 한글 열 이름으로 바꿔 돌려준다.
 */
export async function downloadStandard(pk: string, pageUrl: string) {
  const { cookie, html } = await session(pageUrl);
  const h = (await (
    await fetch(`https://www.data.go.kr/download/columList.json?pk=${pk}&ext=JSON`, {
      headers: { ...UA, Cookie: cookie },
    })
  ).json()) as {
    fileName: string;
    totalCount: number;
    columList: { columCode: string; columNm: string }[];
    tableVO: { colNmList: string[] | string; svcTableNm: string };
  };
  const names = new Map(h.columList.map((c) => [c.columCode, c.columNm]));
  const rows: Record<string, unknown>[] = [];
  const per = 10000;
  for (let page = 1; page <= Math.ceil(h.totalCount / per); page++) {
    const qs = new URLSearchParams();
    for (const c of ([] as string[]).concat(h.tableVO.colNmList)) qs.append('colNmList', c);
    qs.set('totalCount', String(h.totalCount));
    qs.set('svcTableNm', h.tableVO.svcTableNm);
    qs.set('perPage', String(per));
    qs.set('page', String(page));
    const r = await fetch(
      `https://www.data.go.kr/download/standard.json?publicDataPk=${pk}&${qs}`,
      {
        headers: { ...UA, Cookie: cookie },
      },
    );
    const part = (await r.json()) as Record<string, unknown>[];
    for (const row of part)
      rows.push(Object.fromEntries(Object.entries(row).map(([k, v]) => [names.get(k) ?? k, v])));
    await sleep(300);
  }
  if (rows.length !== h.totalCount)
    throw new Error(`${h.fileName}: ${h.totalCount}건 중 ${rows.length}건만 받았어요`);
  return { fileName: h.fileName, rows, license: await licenseOf(pk, html) };
}

/** 공공데이터포털 파일데이터 내려받기(페이지의 다운로드 버튼과 같은 경로, 키 없음) */
export async function downloadFileData(pk: string, pageUrl: string) {
  const { cookie, html } = await session(pageUrl);
  const detailPk = /publicDataDetailPk" value="(uddi:[0-9a-f-]+)"/.exec(html)?.[1];
  if (!detailPk) throw new Error(`${pageUrl}: 파일 id를 찾지 못했어요`);
  const meta = (await (
    await fetch(
      `https://www.data.go.kr/tcs/dss/selectFileDataDownload.do?publicDataDetailPk=${detailPk}&publicDataPk=${pk}&atchFileId=&fileDetailSn=1&publicDataTyCode=PR0051`,
      { headers: { ...UA, Cookie: cookie } },
    )
  ).json()) as {
    status: boolean;
    atchFileId: string;
    fileDetailSn: string | number;
    dataSetFileDetailInfo: { dataNm: string; updtDt?: string };
  };
  if (!meta.status) throw new Error(`${pageUrl}: 내려받기 정보 실패`);
  const r = await fetch(
    `https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId=${meta.atchFileId}&fileDetailSn=${meta.fileDetailSn}&insertDataPrcus=N`,
    { headers: { 'User-Agent': UA['User-Agent'], Cookie: cookie } },
  );
  if (!r.ok) throw new Error(`${pageUrl}: 파일 HTTP ${r.status}`);
  return {
    bytes: Buffer.from(await r.arrayBuffer()),
    dataNm: meta.dataSetFileDetailInfo.dataNm,
    updated: meta.dataSetFileDetailInfo.updtDt ?? null,
    license: await licenseOf(pk, html),
  };
}

/** 상가(상권)정보 시군구 × 중분류 전체 페이지 */
async function fetchAcademiesFor(key: string, sgg: string, mid: string) {
  const items: Record<string, unknown>[] = [];
  let stdrYm: string | null = null;
  for (let page = 1; ; page++) {
    const url =
      `https://apis.data.go.kr/B553077/api/open/sdsc2/storeListInDong?serviceKey=${encodeURIComponent(key)}` +
      `&divId=signguCd&key=${sgg}&indsMclsCd=${mid}&numOfRows=1000&pageNo=${page}&type=json`;
    const j = (await fetchJson(url, {
      label: `상가정보 ${sgg} ${mid} ${page}쪽`,
      secrets: [key],
      check: (b) => {
        const c = (b as { header?: { resultCode?: string } }).header?.resultCode;
        if (c !== '00' && c !== '03') throw new Error(`resultCode ${c}`);
      },
    })) as {
      header: { resultCode: string; stdrYm?: string };
      body?: { items?: Record<string, unknown>[]; totalCount?: number };
    };
    if (j.header.resultCode === '03') break; // 자료 없음
    stdrYm = j.header.stdrYm ?? stdrYm;
    const got = j.body?.items ?? [];
    items.push(...got);
    if (!got.length || items.length >= (j.body?.totalCount ?? 0)) break;
  }
  return { items, stdrYm };
}

function writeAtomic(file: string, data: string | Buffer) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

export async function main(): Promise<void> {
  const fetchedAt = new Date().toISOString();
  const meta: Record<string, unknown> = { fetched_at: fetchedAt, items: {} };
  const items = meta.items as Record<string, unknown>;
  const pending: [string, string | Buffer][] = [];

  // 1. 초·중학교
  const sch = await downloadStandard(DATASETS.schools.pk, DATASETS.schools.url);
  const ps = parseSchools(sch.rows);
  if (ps.schools.length < 1000) throw new Error(`학교가 ${ps.schools.length}개뿐이에요`);
  items.schools = {
    ...DATASETS.schools,
    license: sch.license,
    rows: sch.rows.length,
    kept: ps.schools.length,
    excluded: ps.excluded,
    as_of: ps.schools[0]?.as_of ?? null,
  };
  pending.push([path.join(EDU_RAW_DIR, 'schools.json'), JSON.stringify(sch.rows)]);
  console.log(`학교 ${sch.rows.length}행 → 초·중 운영 ${ps.schools.length}곳 (${sch.license})`);

  // 2. 도서관
  const lib = await downloadStandard(DATASETS.libraries.pk, DATASETS.libraries.url);
  const pl = parseLibraries(lib.rows);
  items.libraries = {
    ...DATASETS.libraries,
    license: lib.license,
    rows: lib.rows.length,
    kept: pl.libraries.length,
    excluded: pl.excluded,
  };
  pending.push([path.join(EDU_RAW_DIR, 'libraries.json'), JSON.stringify(lib.rows)]);
  console.log(`도서관 ${lib.rows.length}행 → 좌표 있음 ${pl.libraries.length}곳 (${lib.license})`);

  // 3. 통학구역 SHP + 연계 CSV
  const zip = await downloadFileData(DATASETS.zones.pk, DATASETS.zones.url);
  const files = unzipSync(new Uint8Array(zip.bytes));
  const shpName = Object.keys(files).find((n) => n.toLowerCase().endsWith('.shp'));
  if (!shpName) throw new Error('통학구역 압축에 .shp가 없어요');
  for (const [n, b] of Object.entries(files)) {
    const ext = path.extname(n).toLowerCase();
    if (['.shp', '.shx', '.dbf', '.prj', '.cpg'].includes(ext))
      pending.push([path.join(EDU_RAW_DIR, 'zones', `school-zones${ext}`), Buffer.from(b)]);
  }
  const link = await downloadFileData(DATASETS.zoneLink.pk, DATASETS.zoneLink.url);
  const linkText = iconv.decode(link.bytes, 'cp949');
  const links = parseZoneLinks(linkText);
  if (links.size < 1000) throw new Error(`통학구역 연계가 ${links.size}개뿐이에요`);
  items.zones = {
    ...DATASETS.zones,
    license: zip.license,
    file: zip.dataNm,
    updated: zip.updated,
    link_dataset: { ...DATASETS.zoneLink, license: link.license, file: link.dataNm },
    linked_zones: links.size,
  };
  pending.push([path.join(EDU_RAW_DIR, 'zone-link.csv'), linkText]);
  console.log(`통학구역 ${zip.dataNm} (${zip.license}), 연계 학구 ${links.size}개`);

  // 4. 학원(상가정보 2순위)
  const key = getSecret('DATA_GO_KR_API_KEY');
  if (!key) {
    items.academies = {
      ...DATASETS.academies,
      status: 'skipped',
      reason: 'DATA_GO_KR_API_KEY 없음',
    };
    console.log('학원: 키가 없어 건너뜀');
  } else {
    const page = await session(DATASETS.academies.url);
    const all: Record<string, unknown>[] = [];
    let stdrYm: string | null = null;
    const bySgg: Record<string, number> = {};
    for (const s of ACADEMY_SGG)
      for (const mid of ACADEMY_MIDDLE_CODES) {
        const r = await fetchAcademiesFor(key, s.code, mid);
        stdrYm = r.stdrYm ?? stdrYm;
        all.push(...r.items);
        bySgg[s.name] = (bySgg[s.name] ?? 0) + r.items.length;
      }
    const pa = parseAcademies(all);
    // 강남구는 지도 스냅샷 학원 수(3,033)와 크게 다르면 멈춘다
    const gangnam = pa.academies.filter((a) => a.bjd_code?.startsWith('11680')).length;
    if (gangnam < 1000) throw new Error(`강남구 학원이 ${gangnam}곳뿐이에요`);
    items.academies = {
      ...DATASETS.academies,
      license: await licenseOf(DATASETS.academies.pk, page.html),
      stdrYm,
      rows: all.length,
      kept: pa.academies.length,
      gangnam,
      by_sgg_rows: bySgg,
      excluded: pa.excluded,
      seoul_first_choice: UNAVAILABLE.academySeoul,
    };
    // 필요한 열만 저장
    pending.push([
      path.join(EDU_RAW_DIR, 'academies.json'),
      JSON.stringify({ stdrYm, items: pa.academies }),
    ]);
    console.log(
      `학원 ${all.length}행 → 6개 분류 ${pa.academies.length}곳(강남구 ${gangnam}) 기준 ${stdrYm}`,
    );
  }

  // 5. 어린이집·유치원: 받지 않음
  items.daycare = { status: 'unavailable', ...UNAVAILABLE.daycare };
  items.kindergarten = { status: 'unavailable', ...UNAVAILABLE.kindergarten };

  for (const [f, d] of pending) writeAtomic(f, d);
  writeAtomic(path.join(EDU_RAW_DIR, 'meta.json'), JSON.stringify(meta, null, 2));
  console.log(`→ ${path.relative(ROOT, EDU_RAW_DIR)} (${pending.length + 1}개 파일)`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((e) => {
    console.error(
      `교육 시설 자료를 받지 못했어요(기존 원자료는 그대로): ${e instanceof Error ? e.message : e}`,
    );
    process.exit(1);
  });
}
