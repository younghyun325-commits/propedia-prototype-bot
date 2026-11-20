/** P33 F-1 OA-1095(서울시 노선정보조회) 키 동작 확인 1회. 키 값은 출력하지 않는다. */
import { readEnvFile } from '../lib/env';
async function main(): Promise<void> {
  const env = readEnvFile();
  const id = process.argv[2] ?? '100100118';
  for (const [name, key] of [['SEOUL_OPEN_DATA_KEY', env.SEOUL_OPEN_DATA_KEY], ['DATA_GO_KR_API_KEY', env.DATA_GO_KR_API_KEY]] as const) {
    if (!key) continue;
    for (const op of ['getStaionByRoute', 'getRoutePath']) {
      const url = `http://ws.bus.go.kr/api/rest/busRouteInfo/${op}?ServiceKey=${encodeURIComponent(key)}&busRouteId=${id}&resultType=json`;
      try {
        const r = await fetch(url);
        const t = await r.text();
        console.log(name, op, r.status, t.split(key).join('***').slice(0, 300));
      } catch (e) {
        console.log(name, op, 'ERR', e instanceof Error ? e.message : String(e));
      }
    }
  }
}
void main();
