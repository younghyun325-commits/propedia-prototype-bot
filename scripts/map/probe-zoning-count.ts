/**
 * P33 D-2 강남구 용도지역 종류 세기(개발 중 1회). 브이월드 데이터 API(LT_C_UQ111, 속성만·도형 없이)로 강남구 경계 상자를 조회해
 * 이름(uname)별 개수를 출력한다. 결과는 저장하지 않는다(출력만, docs/plan/P33-color-table.md에 옮겨 적음). 키 값은 출력하지 않는다.
 */
import { readEnvFile } from '../lib/env';

async function main(): Promise<void> {
  const env = readEnvFile();
  const key = env.VWORLD_API_KEY;
  if (!key) throw new Error('VWORLD_API_KEY가 없어요');
  const count = new Map<string, number>();
  const sgg = new Map<string, number>();
  let page = 1;
  let total = 0;
  let firstProps: Record<string, unknown> | null = null;
  for (;;) {
    const q = new URLSearchParams({
      service: 'data', request: 'GetFeature', data: 'LT_C_UQ111', key, domain: env.VWORLD_DOMAIN ?? '',
      geomFilter: 'BOX(127.01,37.45,127.13,37.54)', size: '1000', page: String(page), geometry: 'false', attribute: 'true', format: 'json', crs: 'EPSG:4326',
    });
    const r = await fetch(`https://api.vworld.kr/req/data?${q}`);
    const j = (await r.json()) as { response: { status: string; error?: unknown; page?: { total: string; current: string }; result?: { featureCollection: { features: { properties: Record<string, unknown> }[] } } } };
    if (j.response.status !== 'OK') {
      console.log('status', j.response.status, JSON.stringify(j.response.error ?? null));
      break;
    }
    const feats = j.response.result!.featureCollection.features;
    firstProps ??= feats[0]?.properties ?? null;
    for (const f of feats) {
      const p = f.properties;
      const code = `${String(p.sido_name ?? '')} ${String(p.sigg_name ?? '')}`.trim() || '?';
      sgg.set(code, (sgg.get(code) ?? 0) + 1);
      if (!/강남구$/.test(code)) continue;
      const name = String(p.uname ?? p.dgm_nm ?? '?');
      count.set(name, (count.get(name) ?? 0) + 1);
      total++;
    }
    const pg = j.response.page!;
    if (Number(pg.current) >= Number(pg.total)) break;
    page++;
  }
  console.log('속성 예(키 이름):', firstProps ? Object.keys(firstProps).join(', ') : '없음');
  console.log('시군구별 개수:', JSON.stringify(Object.fromEntries(sgg)));
  console.log(`강남구 도형 ${total}개`);
  for (const [k, v] of [...count.entries()].sort((a, b) => b[1] - a[1])) console.log(`${k}\t${v}`);
}
main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message.replace(/key=[^&\s]+/gi, 'key=***') : 'error');
  process.exit(1);
});
