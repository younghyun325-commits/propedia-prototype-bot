/**
 * A03 B-1 `npm run fetch:kapt` — 강남구 K-apt 단지 상세 정보(주차)를 받고 관리비 서비스 이용 가능 여부를 한 번 시험한다.
 *
 * - 네트워크는 이 명령에서만 쓴다(verify·테스트는 부르지 않음 — 순수 부분은 scripts/complexes/kapt.ts, 테스트는 픽스처).
 * - 단지 목록·기본 정보(세대수·동 수·사용승인일)는 fetch:complexes가 이미 받은 것(data-src/derived/complexes-kapt.json, 원본 data-src/raw/kapt/basis/)을 쓴다.
 * - 원본은 data-src/raw/kapt/<날짜>/detail/<코드>.json(git 제외) 그대로, 요약은 data-src/derived/kapt-detail.json(커밋, build:complex-master가 읽음).
 * - 키(DATA_GO_KR_API_KEY)가 없거나 `--offline`이면 호출하지 않고 저장된 원본(가장 최근 날짜 폴더)만 읽는다. 원본도 없으면 "K-apt 상세 자료 없음"으로 끝낸다.
 * - 한 단지가 실패해도 나머지는 계속(오류 코드만 기록). 호출 수·걸린 시간을 출력한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getSecret, maskSecrets, ROOT } from '../lib/env';
import { sleep, REQUEST_GAP_MS } from '../lib/http';
import { classifyDataGoKr, parseFetchArgs, readProgress, runJob, type FetchTask } from '../lib/fetchKit';
import { P, todayKst } from '../gangnam/common';
import { apiErrorOf, KAPT_DETAIL_PAGE, KAPT_DETAIL_URL, KAPT_FEE_TITLE, KAPT_FEE_URL, parseKaptDetail, type KaptDetail, type KaptDetailFile } from './kapt';

export const KAPT_DETAIL_OUT = path.join(ROOT, 'data-src', 'derived', 'kapt-detail.json');

/** 상세 원본이 든 날짜 폴더(오래된 것부터) */
function rawDirs(): string[] {
  if (!fs.existsSync(P.rawKapt)) return [];
  return fs
    .readdirSync(P.rawKapt)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && fs.existsSync(path.join(P.rawKapt, d, 'detail')))
    .sort()
    .map((d) => path.join(P.rawKapt, d));
}
/** 단지 하나의 가장 최근 상세 원본(어느 날짜 폴더든) */
function latestDetailFile(code: string): string | null {
  for (const d of [...rawDirs()].reverse()) {
    const f = path.join(d, 'detail', `${code}.json`);
    if (fs.existsSync(f)) return f;
  }
  return null;
}

async function main(): Promise<void> {
  const t0 = Date.now();
  const offline = process.argv.includes('--offline');
  const key = offline ? null : getSecret('DATA_GO_KR_API_KEY');
  const codes = (JSON.parse(fs.readFileSync(path.join(ROOT, 'data-src', 'derived', 'complexes-kapt.json'), 'utf8')) as { complexes: { kapt_code: string }[] }).complexes
    .map((c) => c.kapt_code)
    .sort();
  const today = todayKst();
  let calls = 0;
  const errors: string[] = [];
  let fee: KaptDetailFile['fee'] = { status: 'unavailable', title: KAPT_FEE_TITLE, http: null, code: null, message: 'not_checked', checked_on: today };
  if (key) {
    const rawDir = path.join(P.rawKapt, today);
    fs.mkdirSync(path.join(rawDir, 'detail'), { recursive: true });
    const k = encodeURIComponent(key);
    // A03b(D292): 공통 장치(scripts/lib/fetchKit) — 어느 날짜 폴더에든 이미 받은 단지는 다시 부르지 않는다(`--refresh`면 다시).
    // 게이트웨이 일시 오류(04 등)는 잠깐 실패로 다시 시도하고, 끝내 오류면 저장하지 않는다(failed).
    const tasks: FetchTask[] = codes
      .filter((code) => process.argv.includes('--refresh') || !latestDetailFile(code))
      .map((code) => ({
        key: code,
        url: `${KAPT_DETAIL_URL}?serviceKey=${k}&kaptCode=${encodeURIComponent(code)}`,
        save: (body: string) => fs.writeFileSync(path.join(rawDir, 'detail', `${code}.json`), JSON.stringify(JSON.parse(body) as unknown, null, 1)),
      }));
    const args = parseFetchArgs(process.argv, { defaultMaxCalls: 300, capMaxCalls: 1000 });
    const r = await runJob({
      job: 'kapt-detail',
      dir: path.join(ROOT, 'data-src', 'raw', 'kapt-detail'),
      tasks,
      args: { ...args, fresh: true },
      classify: (s, b) => classifyDataGoKr(s, b),
      authHint: '공공데이터포털 "공동주택 기본 정보제공 서비스" 활용 신청·DATA_GO_KR_API_KEY를 확인하세요.',
      secrets: [key],
    });
    calls += r.called;
    if (args.dryRun) return;
    for (const [c, f] of Object.entries(readProgress(path.join(ROOT, 'data-src', 'raw', 'kapt-detail'))?.failed ?? {})) errors.push(`${c}: 코드 ${f.code ?? '-'}`);
    // 관리비: 은마 한 단지·지난해 9월로 한 번만 시험(값은 저장하지 않음)
    await sleep(REQUEST_GAP_MS);
    try {
      const r = await fetch(`${KAPT_FEE_URL}?serviceKey=${k}&kaptCode=A13583507&searchDate=${Number(today.slice(0, 4)) - 1}09`);
      calls++;
      const text = await r.text();
      const err = apiErrorOf(r.status, text);
      fee = { status: r.ok && (err.code === null || err.code === '00') ? 'available' : 'unavailable', title: KAPT_FEE_TITLE, ...err, checked_on: today };
    } catch (e) {
      fee = { status: 'unavailable', title: KAPT_FEE_TITLE, http: null, code: null, message: maskSecrets(String(e), [key]).slice(0, 80), checked_on: today };
    }
  } else {
    if (!rawDirs().length) {
      console.log(`fetch:kapt: ${offline ? '--offline' : '키(DATA_GO_KR_API_KEY)가 없어'} 호출하지 않았고 저장된 원본도 없어요 — K-apt 상세 자료 없음. 결과 파일은 그대로 둡니다.`);
      return;
    }
    // 이전 요약의 관리비 시험 결과를 그대로 둔다
    if (fs.existsSync(KAPT_DETAIL_OUT)) fee = (JSON.parse(fs.readFileSync(KAPT_DETAIL_OUT, 'utf8')) as KaptDetailFile).fee;
  }
  const complexes: Record<string, KaptDetail> = {};
  const missing: string[] = [];
  const used = new Set<string>();
  for (const code of codes) {
    const file = latestDetailFile(code);
    if (!file) {
      missing.push(code);
      continue;
    }
    try {
      complexes[code] = parseKaptDetail(JSON.parse(fs.readFileSync(file, 'utf8')));
      used.add(path.basename(path.dirname(path.dirname(file))));
    } catch (e) {
      errors.push(`${code}: ${e instanceof Error ? e.message : String(e)}`);
      missing.push(code);
    }
  }
  // 받은 날 = 쓴 원본 폴더 중 가장 늦은 날(실행 시각이 아님)
  const fetchedAt = [...used].sort().at(-1) ?? today;
  const out: KaptDetailFile = {
    generated_at: fetchedAt,
    sources: [{ title: '국토교통부_공동주택 기본 정보제공 서비스(상세 정보)', url: KAPT_DETAIL_PAGE, fetched_at: fetchedAt }],
    fee,
    complexes,
    missing,
  };
  fs.writeFileSync(KAPT_DETAIL_OUT, `${JSON.stringify(out, null, 1)}\n`);
  const withParking = Object.values(complexes).filter((c) => c.parking_total !== null).length;
  console.log(
    `fetch:kapt: 단지 ${codes.length} · 상세 정보 ${Object.keys(complexes).length}(주차 있음 ${withParking}) · 못 받음 ${missing.length} · 호출 ${calls}회 · ${((Date.now() - t0) / 1000).toFixed(1)}초`,
  );
  console.log(`  관리비(${KAPT_FEE_TITLE}): ${fee.status} · HTTP ${fee.http ?? '-'} · 코드 ${fee.code ?? '-'} ${fee.message ?? ''}`);
  for (const e of errors.slice(0, 20)) console.log(`  오류 ${e}`);
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  main().catch((e) => {
    console.error(`fetch:kapt 실패: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  });
}
