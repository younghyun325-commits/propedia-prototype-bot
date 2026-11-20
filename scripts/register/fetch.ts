/**
 * P34 B-2 건축물대장 받기: npm run fetch:register (-- --refresh 면 캐시를 쓰지 않고 다시)
 * 대상은 아파트·오피스텔 단지 PNU 전부(targets.ts). 결과는 캐시에만(git 제외), 화면용 파일은 build:register가 만든다.
 * 끝에 호출 수·캐시 적중 수·실패 PNU를 출력한다. 호출량 제한·키 문제면 멈추고 다음 실행 때 캐시부터 이어 받는다.
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getSecret, maskSecrets } from '../lib/env';
import { sleep } from '../lib/http';
import { fileCache } from './cache';
import { fetchRegister } from './fetchCore';
import { HUB_OP_LIST } from './hub';
import { allPnus, readTargets } from './targets';

async function main() {
  const key = getSecret('DATA_GO_KR_API_KEY');
  if (!key) {
    console.warn('DATA_GO_KR_API_KEY가 .env.local에 없어 건너뜁니다');
    return;
  }
  const targets = readTargets();
  const pnus = allPnus(targets);
  console.log(`건축물대장: 단지 ${targets.length}곳, PNU ${pnus.length}개(겹침 제외), 작업 ${HUB_OP_LIST.join(', ')}`);
  const t0 = Date.now();
  const stats = await fetchRegister(pnus, HUB_OP_LIST, {
    fetchImpl: (u) => fetch(u),
    sleep,
    now: () => Date.now(),
    cache: fileCache(),
    serviceKey: key,
  }, { refresh: process.argv.includes('--refresh') });
  const mask = (s: string) => maskSecrets(s, [key]);
  console.log(
    `호출 ${stats.calls}회(다시 시도 ${stats.retries}) · 캐시 적중 ${stats.cacheHits}쪽 · 다 받은 PNU ${stats.fetchedPnus}/${pnus.length} · 실패 ${stats.failed.length}건 · ${((Date.now() - t0) / 1000).toFixed(1)}초`,
  );
  for (const f of stats.failed.slice(0, 30)) console.log(`  실패 ${f.pnu} ${f.op}: ${mask(f.reason)}`);
  if (stats.stopped) {
    const why = stats.stopped.kind === 'quota' ? '하루 호출량 제한' : '서비스키 문제(활용 신청·등록 확인)';
    console.warn(`멈춤: ${why} — ${mask(stats.stopped.reason)} (PNU ${stats.stopped.atPnu}에서). 다음 실행 때 캐시부터 이어 받아요`);
    process.exitCode = stats.stopped.kind === 'auth' ? 2 : 0;
  }
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
