/**
 * 강남구 공동주택 단지 목록 + 기본 정보 → data-src/derived/complexes-kapt.json
 *   npm run fetch:complexes            (단지별 기본 정보 원본이 있으면 재사용)
 *   npm run fetch:complexes -- --refresh  (기본 정보도 모두 새로 받기)
 *   npm run fetch:complexes -- --allow-partial  (기본 정보를 끝내 못 받은 단지는 목록 값만 넣고 basis_missing에 남김)
 *
 * - 키: .env.local DATA_GO_KR_API_KEY(출력하지 않는다).
 * - 시군구 기준 조회(getSigunguAptList4, sigunguCode=11680)가 있어 법정동마다 조회하지 않는다.
 * - 원본 응답: data-src/raw/kapt/(gitignore). 실패·검증 오류면 기존 결과 파일을 바꾸지 않는다.
 * - data-src/gangnam-bjd.yaml이 없으면 단지 목록의 (bjdCode, as3)로 처음 한 번 만든다(사람이 확인해 고정).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getSecret } from './lib/env';
import { fetchJson } from './lib/http';
import {
  KAPT_BASIS_FIELDS,
  KAPT_BASIS_URL,
  KAPT_LIST_FIELDS,
  KAPT_LIST_URL,
  KAPT_SOURCES,
  checkGateway,
  kaptBody,
  mapBasis,
  mapListItem,
  type KaptComplex,
  type KaptListItem,
} from './gangnam/kapt';

/** 기본 정보 없이 목록 값만 있는 단지 */
function listOnly(it: KaptListItem): KaptComplex {
  return {
    kapt_code: it.kapt_code,
    name: it.name,
    kapt_type: '',
    bjd_code: it.bjd_code,
    dong_name: it.dong_name,
    jibun_address: '',
    kapt_addr_raw: '',
    road_address: '',
    pnu: null,
    pnu_alt: [],
    households: null,
    buildings: null,
    approved_on: null,
    heating: null,
    hallway: null,
  };
}
import {
  LAWD_CD,
  P,
  bjdYamlText,
  derivedFile,
  readBjdYaml,
  relPath,
  writeJsonAtomic,
  writeTextAtomic,
  type DerivedHeader,
} from './gangnam/common';

export const COMPLEXES_KAPT = derivedFile('complexes-kapt.json');

export interface ComplexesKaptFile extends DerivedHeader {
  sigungu: string;
  list_total: number;
  /** --allow-partial로 기본 정보 없이 목록 값만 넣은 단지 코드(보통 빈 배열) */
  basis_missing: string[];
  complexes: KaptComplex[];
}

export function validateComplexesKapt(f: ComplexesKaptFile): string[] {
  const errors: string[] = [];
  if (f.complexes.length !== f.list_total) {
    errors.push(`단지 목록 ${f.list_total}개 중 ${f.complexes.length}개만 기본 정보를 받았어요`);
  }
  const seen = new Set<string>();
  for (const c of f.complexes) {
    if (seen.has(c.kapt_code)) errors.push(`단지 코드 중복: ${c.kapt_code}`);
    seen.add(c.kapt_code);
    if (!/^11680\d{5}$/.test(c.bjd_code))
      errors.push(`${c.kapt_code}: 강남구 법정동 코드가 아니에요(${c.bjd_code})`);
    if (!c.name) errors.push(`${c.kapt_code}: 단지명이 없어요`);
  }
  return errors;
}

async function main() {
  const key = getSecret('DATA_GO_KR_API_KEY');
  if (!key) {
    console.error('DATA_GO_KR_API_KEY가 없어요. .env.local에 넣은 뒤 다시 실행하세요');
    process.exit(1);
  }
  const refresh = process.argv.includes('--refresh');
  const k = encodeURIComponent(key);
  const fetchedAt = new Date().toISOString();
  fs.mkdirSync(path.join(P.rawKapt, 'basis'), { recursive: true });

  // 1) 단지 목록(시군구)
  const listItems: ReturnType<typeof mapListItem>[] = [];
  let total: number;
  let calls = 0;
  for (let page = 1; ; page++) {
    const rawList = path.join(P.rawKapt, `list-p${page}.json`);
    const url = `${KAPT_LIST_URL}?serviceKey=${k}&sigunguCode=${LAWD_CD}&pageNo=${page}&numOfRows=1000`;
    let json: unknown;
    try {
      json = await fetchJson(url, {
        label: `단지 목록 ${page}쪽`,
        secrets: [key],
        check: checkGateway,
        backoffMs: 2000,
      });
      calls++;
      fs.writeFileSync(rawList, JSON.stringify(json, null, 1));
    } catch (e) {
      // 게이트웨이가 간헐적으로 막힐 때: 24시간 안에 받은 목록 원본이 있으면 재사용한다
      const fresh =
        fs.existsSync(rawList) && Date.now() - fs.statSync(rawList).mtimeMs < 24 * 3600_000;
      if (!fresh) throw e;
      console.warn(
        `단지 목록 ${page}쪽 요청 실패 → 24시간 안에 받은 원본 재사용 (${e instanceof Error ? e.message : String(e)})`,
      );
      json = JSON.parse(fs.readFileSync(rawList, 'utf8'));
    }
    const body = kaptBody(json, `단지 목록 ${page}쪽`);
    const missing = KAPT_LIST_FIELDS.filter((f) => body.items.some((it) => !(f in it)));
    if (missing.length) throw new Error(`단지 목록 응답에 필드가 없어요: ${missing.join(', ')}`);
    total = body.totalCount;
    listItems.push(...body.items.map(mapListItem));
    if (listItems.length >= total || body.items.length === 0) break;
  }
  console.log(`단지 목록: ${listItems.length}개 (totalCount ${total})`);

  // 2) 법정동 목록 처음 만들기
  const bjd = readBjdYaml();
  if (bjd.length === 0) {
    const pairs = new Map<string, string>();
    for (const it of listItems)
      if (it.bjd_code && it.dong_name) pairs.set(it.bjd_code, it.dong_name);
    writeTextAtomic(
      P.bjdYaml,
      bjdYamlText(
        [...pairs].map(([code, name]) => ({ code, name })),
        `${KAPT_SOURCES.list.title} 시군구 조회 응답의 bjdCode·as3 (${fetchedAt.slice(0, 10)}). 실거래 응답의 umdCd·umdNm과 대조 필요`,
      ),
    );
    console.log(`${relPath(P.bjdYaml)}를 만들었어요(${pairs.size}개 법정동). 확인해 고정하세요`);
  }

  // 3) 단지별 기본 정보
  const complexes: KaptComplex[] = [];
  const failed: string[] = [];
  const missingBasis: KaptListItem[] = [];
  const allowPartial = process.argv.includes('--allow-partial');
  let reused = 0;
  for (const it of listItems) {
    const rawFile = path.join(P.rawKapt, 'basis', `${it.kapt_code}.json`);
    let json: unknown;
    if (!refresh && fs.existsSync(rawFile)) {
      json = JSON.parse(fs.readFileSync(rawFile, 'utf8'));
      reused++;
    } else {
      const url = `${KAPT_BASIS_URL}?serviceKey=${k}&kaptCode=${encodeURIComponent(it.kapt_code)}`;
      try {
        json = await fetchJson(url, {
          label: `기본 정보 ${it.kapt_code}`,
          secrets: [key],
          check: checkGateway,
          backoffMs: 2000,
        });
      } catch (e) {
        // 한 단지가 실패해도 나머지는 계속 받아 원본을 쌓는다. 결과 파일은 모두 받았을 때만 쓴다.
        failed.push(`${it.kapt_code} ${it.name}: ${e instanceof Error ? e.message : String(e)}`);
        missingBasis.push(it);
        continue;
      }
      calls++;
      fs.writeFileSync(rawFile, JSON.stringify(json, null, 1));
    }
    const body = kaptBody(json, `기본 정보 ${it.kapt_code}`);
    const item = body.item ?? body.items[0];
    if (!item) throw new Error(`기본 정보 ${it.kapt_code}: item이 없어요`);
    const missing = KAPT_BASIS_FIELDS.filter((f) => !(f in item));
    if (missing.length)
      throw new Error(`기본 정보 ${it.kapt_code}: 필드가 없어요: ${missing.join(', ')}`);
    complexes.push(mapBasis(item, it));
  }
  complexes.sort((a, b) => (a.kapt_code < b.kapt_code ? -1 : 1));
  if (failed.length && allowPartial) {
    // 기본 정보를 끝내 못 받은 단지: 목록 값(이름·법정동)만 넣고 분류·PNU는 비운다(매칭은 bjd_name만 가능)
    console.warn(`--allow-partial: 기본 정보 없는 단지 ${failed.length}개를 목록 값만으로 넣어요`);
    for (const it of missingBasis) complexes.push(listOnly(it));
    complexes.sort((a, b) => (a.kapt_code < b.kapt_code ? -1 : 1));
  } else if (failed.length) {
    console.error(
      `기본 정보 ${failed.length}개 단지를 받지 못했어요(API 호출 ${calls}회, 원본 ${listItems.length - failed.length}개 확보). ` +
        '결과 파일을 바꾸지 않았어요. 다시 실행하면 빠진 단지만 다시 받습니다',
    );
    for (const f of failed.slice(0, 10)) console.error(`  - ${f}`);
    process.exit(1);
  }

  const file: ComplexesKaptFile = {
    generated_at: fetchedAt,
    sources: [
      { title: KAPT_SOURCES.list.title, url: KAPT_SOURCES.list.page, fetched_at: fetchedAt },
      { title: KAPT_SOURCES.basis.title, url: KAPT_SOURCES.basis.page, fetched_at: fetchedAt },
    ],
    sigungu: LAWD_CD,
    list_total: total,
    basis_missing: missingBasis.map((m) => m.kapt_code),
    complexes,
  };
  writeJsonAtomic([{ file: COMPLEXES_KAPT, data: file, pretty: true }], () =>
    validateComplexesKapt(file),
  );

  const types = new Map<string, number>();
  for (const c of complexes)
    types.set(c.kapt_type || '(없음)', (types.get(c.kapt_type || '(없음)') ?? 0) + 1);
  console.log(`API 호출 ${calls}회, 기본 정보 원본 재사용 ${reused}개`);
  console.log(`단지 ${complexes.length}개 → ${relPath(COMPLEXES_KAPT)}`);
  console.log(`  단지 분류: ${[...types].map(([t, n]) => `${t} ${n}`).join(', ')}`);
  console.log(
    `  PNU 없음: ${complexes.filter((c) => !c.pnu).length}개, 지번 여러 개: ${complexes.filter((c) => c.pnu_alt.length).length}개`,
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
