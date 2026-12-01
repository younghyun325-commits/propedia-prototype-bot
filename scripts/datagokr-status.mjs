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

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const f = path.join(root, '.env.local');
  const env = fs.existsSync(f) ? parseEnv(fs.readFileSync(f, 'utf8')) : {};
  const key = process.env.DATA_GO_KR_API_KEY || env.DATA_GO_KR_API_KEY;
  if (!key) {
    console.log('DATA_GO_KR_API_KEY 없음 — 부르지 않음');
    process.exit(1);
  }
  let calls = 0;
  for (const t of TARGETS) {
    for (const { form, value } of keyForms(key)) {
      let code;
      try {
        calls += 1;
        const r = await fetch(t.url(value), { signal: AbortSignal.timeout(10000) });
        code = resultCode(r.status, await r.text());
      } catch {
        code = '연결 실패';
      }
      console.log(`${t.id}\t${form}\t${code}\t${codeMeaning(code)}\t${t.title}`);
    }
  }
  console.log(`호출 ${calls}회`);
}
