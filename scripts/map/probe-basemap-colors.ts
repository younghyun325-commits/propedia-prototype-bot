/**
 * P33 B-5 배경 지도 2종(기본·회색)의 바탕 색 확인(개발 중 1회). 강남구 타일 몇 장(브이월드 WMTS)을 받아 가장 많은 색 3개를 출력한다.
 * 그림은 저장하지 않는다. 결과 색은 src/config/colors.ts `BASEMAP_SAMPLE`에 옮겨 적는다. 키 값은 출력하지 않는다.
 */
import sharp from 'sharp';
import { readEnvFile } from '../lib/env';

const lon2x = (lon: number, z: number) => Math.floor(((lon + 180) / 360) * 2 ** z);
const lat2y = (lat: number, z: number) => Math.floor(((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z);

async function main(): Promise<void> {
  const env = readEnvFile();
  const key = env.VWORLD_WMTS_KEY ?? env.VWORLD_API_KEY;
  if (!key) throw new Error('VWORLD_WMTS_KEY가 없어요');
  const z = 16;
  const pts = [[127.0473, 37.5172], [127.0566, 37.4979], [127.0286, 37.5233], [127.0838, 37.4893]];
  for (const layer of ['Base', 'white']) {
    const count = new Map<string, number>();
    for (const [lon, lat] of pts) {
      const url = `https://api.vworld.kr/req/wmts/1.0.0/${key}/${layer}/${z}/${lat2y(lat!, z)}/${lon2x(lon!, z)}.png`;
      const r = await fetch(url, { headers: { Referer: `${env.VWORLD_DOMAIN ?? 'http://localhost'}/` } });
      if (!(r.headers.get('content-type') ?? '').includes('image')) {
        console.log(layer, 'HTTP', r.status, 'not image');
        continue;
      }
      const { data } = await sharp(Buffer.from(await r.arrayBuffer())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      for (let i = 0; i < data.length; i += 3) {
        const h = `#${[data[i]!, data[i + 1]!, data[i + 2]!].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
        count.set(h, (count.get(h) ?? 0) + 1);
      }
    }
    const total = [...count.values()].reduce((a, b) => a + b, 0);
    const top = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([h, n]) => `${h} ${((n / total) * 100).toFixed(1)}%`);
    console.log(layer, top.join(' · '));
  }
}
main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message.replace(/[0-9A-F]{8}-[0-9A-F-]{27}/gi, '***') : 'error');
  process.exit(1);
});
