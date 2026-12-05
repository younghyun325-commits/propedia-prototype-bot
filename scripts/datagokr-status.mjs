/**
 * A08 P1-4 공공데이터포털 활용신청 상태 점검(`npm run check:datagokr`).
 * 공동주택 관리비 3종 + 특일 정보를 **각 1회씩만** 부르고 결과 코드만 출력한다(키·응답 본문은 출력하지 않음).
 * 코드 30 = "등록되지 않은 서비스키" → "활용신청 미승인 또는 서비스 키 불일치".
 * 키는 DATA_GO_KR_API_KEY(.env.local). 무료 API·하루 한도 안(4회).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv } from './env-check.mjs';

const KAPT = 'A10019854'; // 강남구 K-apt 단지 하나(complex-master에 있는 id)
const MONTH = '202609';

export const TARGETS = [
  {
    id: 'fee_common',
    title: '공동주택관리비(공용관리비)',
    url: (k) =>
      `https://apis.data.go.kr/1613000/AptCmnuseManageCostServiceV3/getHsmpLaborCostInfoV3?serviceKey=${k}&kaptCode=${KAPT}&searchDate=${MONTH}&_type=json`,
  },
  {
    id: 'fee_individual',
    title: '공동주택관리비(개별사용료)',
    url: (k) =>
      `https://apis.data.go.kr/1613000/AptIndvdlzManageCostServiceV3/getHsmpHeatCostInfoV3?serviceKey=${k}&kaptCode=${KAPT}&searchDate=${MONTH}&_type=json`,
  },
  {
    id: 'fee_ltrf',
    title: '공동주택관리비(장기수선충당금) — 경로 확인 전',
    url: (k) =>
      `https://apis.data.go.kr/1613000/AptRepairsCostServiceV3/getHsmpLtrmRepairsMthUseAmtInfoV3?serviceKey=${k}&kaptCode=${KAPT}&searchDate=${MONTH}&_type=json`,
  },
  {
    id: 'holiday',
    title: '특일 정보(공휴일)',
    url: (k) =>
      `https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getRestDeInfo?serviceKey=${k}&solYear=2027&solMonth=01&_type=json`,
  },
];

/** 순수: HTTP 상태·본문 → 코드(본문은 밖으로 내보내지 않는다) */
export function resultCode(status, body) {
  const code =
    body.match(/<returnReasonCode>\s*(\d+)\s*</)?.[1] ??
    body.match(/<resultCode>\s*(\d+)\s*</)?.[1] ??
    body.match(/"returnReasonCode"\s*:\s*"?(\d+)/)?.[1] ??
    body.match(/"resultCode"\s*:\s*"?(\d+)/)?.[1] ??
    null;
  return code ?? `HTTP ${status}`;
}

export function codeMeaning(code) {
  if (code === '00' || code === '0' || code === '000') return '정상';
  if (code === '30') return '활용신청 미승인 또는 서비스 키 불일치';
  if (code === '12') return '서비스(경로) 없음';
  if (code === '22') return '하루 한도 초과';
  if (code === '03') return '자료 없음(정상 응답)';
  if (code === 'INCORRECT_KEY') return '키가 맞지 않음(브이월드)';
  if (code === 'UNREGISTERED_DOMAIN' || /^NOT_REGISTERED/.test(code)) return '키 서비스 URL에 없는 주소(브이월드)';
  if (/^LIMIT/.test(code)) return '하루 한도 초과';
  return '기타';
}

/**
 * A10 P1-2(D360): 키를 URL에 넣는 두 형태. (a) .env.local 값 그대로, (b) '%'가 있으면 디코딩 · 없으면 인코딩.
 * 두 형태가 같으면 하나만 돌려준다(같은 호출을 두 번 하지 않음). 키 값은 밖으로 출력하지 않는다.
 */
export function keyForms(key) {
  const a = key;
  let b;
  if (key.includes('%')) {
    try {
      b = decodeURIComponent(key);
    } catch {
      b = key;
    }
  } else {
    b = encodeURIComponent(key);
  }
  return b === a ? [{ form: 'a', value: a }] : [{ form: 'a', value: a }, { form: 'b', value: b }];
}

/**
 * DS11 T1(D579) `npm run check:keys` — 위 4개에 잘 되는 기준 2개(K-apt 기본 정보·아파트 매매 실거래)를 더해 같은 키로 1번씩.
 * 기준 2개가 00인데 관리비·특일이 30이면 "키는 맞고 그 API 활용신청만 안 된 것"으로 읽힌다. 유료 API는 부르지 않는다(S4).
 */
export const BASELINE_TARGETS = [
  {
    id: 'kapt_basis',
    title: '공동주택 기본 정보(K-apt) — 기준',
    url: (k) => `https://apis.data.go.kr/1613000/AptBasisInfoServiceV5/getAphusBassInfoV5?serviceKey=${k}&kaptCode=${KAPT}&_type=json`,
  },
  {
    id: 'apt_trade',
    title: '아파트 매매 실거래 — 기준',
    url: (k) => `https://apis.data.go.kr/1613000/RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev?serviceKey=${k}&LAWD_CD=11680&DEAL_YMD=${MONTH}&pageNo=1&numOfRows=1`,
  },
];

/**
 * DS14-B B0(D630) 공시가격 탭 자료 — 키 이름이 다른 API는 칸마다 keyName·url(키, env)·code(상태, 본문)를 둔다.
 *  - 공동주택 공시가격: 브이월드 `ned/data/getApartHousingPriceAttr`(VWORLD_API_KEY + 키 서비스 URL VWORLD_DOMAIN, 무료·개발키 하루 제한 무제한 표시)
 *  - 개별공시지가: 서울 열린데이터광장 OA-1180 파일 받기(키 없음 — 데이터셋 화면이 열리는지만)
 */
export const PUBPRICE_TARGETS = [
  {
    id: 'pubprice',
    title: '공동주택 공시가격(브이월드)',
    keyName: 'VWORLD_API_KEY',
    url: (k, env) =>
      `https://api.vworld.kr/ned/data/getApartHousingPriceAttr?key=${k}&domain=${encodeURIComponent(env.VWORLD_DOMAIN ?? '')}&pnu=1168010600103160000&stdrYear=2026&format=json&numOfRows=1&pageNo=1`,
    code: (status, body) => (/"apartHousingPrices"/.test(body) ? '00' : (body.match(/INCORRECT_KEY|UNREGISTERED_DOMAIN|NOT_REGISTERED\w*|LIMIT\w*/)?.[0] ?? `HTTP ${status}`)),
  },
  {
    id: 'landprice',
    title: '개별공시지가(서울 열린데이터광장 OA-1180 파일)',
    keyName: null,
    url: () => 'https://data.seoul.go.kr/dataList/OA-1180/S/1/datasetView.do',
    code: (status) => (status === 200 ? '00' : `HTTP ${status}`),
  },
  {
    // DS14-C: 추정가 M6(지역 평균 전세가율)·지수 후보. 키가 없으면 부르지 않음 — 지금 없음(D634·D635). 키 이름은 받으면 이 이름으로 .env.local에.
    id: 'rone',
    title: '한국부동산원 R-ONE 통계(추정가 M6·지수 후보)',
    keyName: 'REB_RONE_API_KEY',
    url: (k) => `https://www.reb.or.kr/r-one/openapi/SttsApiTbl.do?KEY=${k}&Type=json&pIndex=1&pSize=1`,
    code: (status, body) => (status === 200 && /SttsApiTbl/.test(body) && !/ERROR|INFO-1|INFO-2/.test(body) ? '00' : `HTTP ${status}`),
  },
];

/** 코드 30이 하나라도 있으면 표 아래 확인 순서 3줄 */
export const CODE30_STEPS = [
  '1. 공공데이터포털 마이페이지 → 활용신청 현황에서 그 API가 "승인"인지 확인해요.',
  '2. 승인된 지 1~2시간이 지난 뒤 `npm run check:keys`를 다시 돌려요.',
  '3. .env.local의 DATA_GO_KR_API_KEY가 인코딩 키인지 디코딩 키인지 확인해요(이 도구는 두 형태를 모두 시도해요).',
];

/** 순수: 결과 줄 → 표(키 값·URL 없음) */
export function keyTable(rows) {
  const head = ['| API | 키 이름 | 키 | 응답 코드 | 코드 뜻 | 키 형태 |', '|---|---|---|---|---|---|'];
  const body = rows.map((r) => `| ${r.title} | ${r.keyName} | ${r.noKey ? '필요 없음' : r.hasKey ? '있음' : '없음'} | ${r.code} | ${r.meaning} | ${r.form ?? '—'} |`);
  const out = [...head, ...body];
  if (rows.some((r) => r.code === '30')) out.push('', '코드 30이 나온 API는 이렇게 확인해요.', '', ...CODE30_STEPS);
  return out.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const f = path.join(root, '.env.local');
  const env = fs.existsSync(f) ? parseEnv(fs.readFileSync(f, 'utf8')) : {};
  const keyName = 'DATA_GO_KR_API_KEY';
  const key = process.env[keyName] || env[keyName];
  const all = [...BASELINE_TARGETS, ...TARGETS];
  const rows = [];
  let calls = 0;
  // DS14-B(D630) 키 이름이 다른 API — 키(있으면) 그대로 한 번씩
  for (const t of PUBPRICE_TARGETS) {
    const k = t.keyName ? process.env[t.keyName] || env[t.keyName] : '';
    if (t.keyName && !k) {
      rows.push({ title: t.title, keyName: t.keyName, hasKey: false, code: '부르지 않음', meaning: '키 없음', form: null });
      continue;
    }
    let code = '연결 실패';
    try {
      calls += 1;
      const r = await fetch(t.url(k, env), { signal: AbortSignal.timeout(10000) });
      code = t.code(r.status, await r.text());
    } catch {
      code = '연결 실패';
    }
    rows.push({ title: t.title, keyName: t.keyName ?? '—', hasKey: !!t.keyName, noKey: !t.keyName, code, meaning: codeMeaning(code), form: t.keyName ? '.env 값 그대로' : null });
  }
  for (const t of all) {
    if (!key) {
      rows.push({ title: t.title, keyName, hasKey: false, code: '부르지 않음', meaning: '키 없음', form: null });
      continue;
    }
    // (a) 그대로 → 30이면 (b) 다른 형태 한 번 더(두 형태가 같으면 한 번)
    let code = '연결 실패';
    let used = null;
    for (const { form, value } of keyForms(key)) {
      try {
        calls += 1;
        const r = await fetch(t.url(value), { signal: AbortSignal.timeout(10000) });
        code = resultCode(r.status, await r.text());
      } catch {
        code = '연결 실패';
      }
      used = form === 'a' ? '.env 값 그대로' : '인코딩·디코딩 바꿈';
      if (code !== '30') break;
    }
    rows.push({ title: t.title, keyName, hasKey: true, code, meaning: codeMeaning(code), form: used });
  }
  const table = keyTable(rows);
  console.log(table);
  console.log(`\n호출 ${calls}회`);
  if (process.argv.includes('--write')) {
    const day = new Date().toISOString().slice(0, 10);
    const doc = [
      '# 공공데이터 키 상태 (DS11 T1, D579)',
      '',
      `\`npm run check:keys -- --write\`가 쓴 표예요. 확인한 날: ${day}. 키 값·키 일부·요청 주소는 적지 않아요.`,
      '',
      table,
      '',
    ].join('\n');
    fs.writeFileSync(path.join(root, 'docs/data/KEY_STATUS.md'), doc);
    console.log('docs/data/KEY_STATUS.md 썼어요');
  }
}
