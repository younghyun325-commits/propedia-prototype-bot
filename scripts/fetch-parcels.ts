/**
 * P50 C-2 `npm run fetch:parcels` — 단지 필지 경계(브이월드 연속지적도 LP_PA_CBND_BUBUN)를 빌드 때 한 번 받는다(영현 승인 2026-11-25, 원칙 5 예외 D142).
 * 영현 PC에서만 돌린다(키 VWORLD_API_KEY·VWORLD_DOMAIN은 .env.local, 값은 찍지 않음). 사용자 브라우저는 외부에 요청하지 않는다(결과 파일만 배포).
 * 원본 캐시 data-src/raw/parcels/<PNU>.json(git 제외) — 있는 PNU는 다시 받지 않아 끊겼다 다시 돌리면 이어 받는다.
 * 다음 단계 `npm run build:parcels`(네트워크 없음)가 public/data/gangnam/complex-parcels.json을 만든다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, getSecret, maskSecrets, readEnvFile } from './lib/env';
import { readTargets } from './register/targets';
import { parcelTargets, pnuCountDistribution, uniquePnus } from './parcels/targets';
import { fetchParcels, type CachedParcel, type RawFetcher } from './parcels/fetchCore';

export const PARCEL_CACHE_DIR = path.join(ROOT, 'data-src', 'raw', 'parcels');

const fetcher: RawFetcher = async (url, params) => {
  const q = new URLSearchParams(params);
  const r = await fetch(`${url}?${q.toString()}`, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as unknown;
};

async function main() {
  const key = getSecret('VWORLD_API_KEY');
  const domain = (process.env.VWORLD_DOMAIN ?? readEnvFile().VWORLD_DOMAIN ?? '').trim();
  console.log(`[parcels] VWORLD_API_KEY ${key ? `있음(길이 ${key.length})` : '없음'} · VWORLD_DOMAIN ${domain ? '있음' : '없음'}`);
  if (!key) {
    console.log('[parcels] 키가 없어 받지 않아요(C-2 건너뜀)');
    process.exitCode = 2;
    return;
  }
  const targets = parcelTargets(readTargets());
  const pnus = uniquePnus(targets);
  console.log(`[parcels] 단지 ${targets.length}곳 · 필지 ${pnus.length}개 · 단지별 필지 수 ${JSON.stringify(pnuCountDistribution(targets))}`);
  fs.mkdirSync(PARCEL_CACHE_DIR, { recursive: true });
  const file = (p: string) => path.join(PARCEL_CACHE_DIR, `${p}.json`);
  const t0 = Date.now();
  const s = await fetchParcels(pnus, {
    fetcher,
    key,
    domain,
    cache: {
      has: (p) => fs.existsSync(file(p)),
      write: (p: CachedParcel) => fs.writeFileSync(file(p.pnu), JSON.stringify(p) + '\n'),
    },
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    log: (l) => console.log(maskSecrets(l, [key])),
    mask: (x) => maskSecrets(x, [key]),
  });
  console.log(
    `[parcels] ${s.status} · 대상 ${s.targets} · 캐시 ${s.cached} · 새로 받음 ${s.fetched} · 없음 ${s.notFound} · 실패 ${s.failed.length} · 요청 ${s.requests} · ${((Date.now() - t0) / 1000).toFixed(1)}초`,
  );
  if (s.failed.length) console.log(`[parcels] 실패 PNU: ${s.failed.join(', ')}`);
  if (s.status === 'aborted') process.exitCode = 3;
}

main().catch((e) => {
  console.error(`[parcels] 오류: ${maskSecrets(e instanceof Error ? e.message : String(e), [getSecret('VWORLD_API_KEY')])}`);
  process.exitCode = 1;
});
