/**
 * P33 D-2 용도지역 색인 표본 비교(개발 중 1회). 용도지역을 아는 강남구 필지 5곳(parcel-context.json 건축물대장 지역)의
 * GIS 건물 중심점에서 브이월드 WMS(lt_c_uq111) 그림을 작게 받아 가운데 화소 색을 읽고, 색인 표(src/config/zoningExplain.ts)의 색과 비교한다.
 * WMS 그림은 반투명(불투명도 0.6)이라 흰 바탕에 겹친 색으로 비교한다(범례 그림도 흰 바탕). 그림은 저장하지 않는다(화소 색만 출력). 키 값은 출력하지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ROOT, readEnvFile } from '../lib/env';
import { ZONING_LEGEND } from '../../src/config/zoningExplain';
import { over } from '../../src/lib/colorCheck';

const SAMPLES: { pnu: string; zone: string }[] = [
  { pnu: '1168010100107370000', zone: '일반상업지역' },
  { pnu: '1168011400106370000', zone: '제1종일반주거지역' },
  { pnu: '1168010700106210000', zone: '제2종일반주거지역' },
  { pnu: '1168011400106230000', zone: '제1종일반주거지역' },
  { pnu: '1168011400106400007', zone: '제2종일반주거지역' },
];

const merc = (lon: number, lat: number) => [(lon * 20037508.34) / 180, (Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / (Math.PI / 180)) * (20037508.34 / 180)] as const;

async function main(): Promise<void> {
  const env = readEnvFile();
  const key = env.VWORLD_API_KEY;
  if (!key) throw new Error('VWORLD_API_KEY가 없어요');
  const cents = (JSON.parse(fs.readFileSync(path.join(ROOT, 'data-src', 'derived', 'pnu-centroids.json'), 'utf8')) as { centroids: { pnu: string; lat: number; lon: number }[] }).centroids;
  const byPnu = new Map(cents.map((c) => [c.pnu, c]));
  for (const s of SAMPLES) {
    const c = byPnu.get(s.pnu);
    if (!c) {
      console.log(`${s.pnu}\t${s.zone}\t중심점 없음`);
      continue;
    }
    const [x, y] = merc(c.lon, c.lat);
    const h = 8; // 반경 8m 상자
    const q = new URLSearchParams({
      SERVICE: 'WMS', REQUEST: 'GetMap', VERSION: '1.3.0', LAYERS: 'lt_c_uq111', STYLES: 'lt_c_uq111', CRS: 'EPSG:3857',
      BBOX: `${x - h},${y - h},${x + h},${y + h}`, WIDTH: '16', HEIGHT: '16', FORMAT: 'image/png', TRANSPARENT: 'TRUE', KEY: key, DOMAIN: env.VWORLD_DOMAIN ?? '',
    });
    const r = await fetch(`https://api.vworld.kr/req/wms?${q}`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (!(r.headers.get('content-type') ?? '').includes('image')) {
      console.log(`${s.pnu}\t${s.zone}\tHTTP ${r.status} 그림 아님: ${buf.toString('utf8').slice(0, 160)}`);
      continue;
    }
    const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const i = (8 * info.width + 8) * 4;
    const hex = `#${[data[i]!, data[i + 1]!, data[i + 2]!].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    const legend = ZONING_LEGEND.find((z) => z.name === s.zone)?.color ?? '(색인에 없음)';
    const onWhite = over(hex, data[i + 3]! / 255, '#ffffff');
    console.log(`${s.pnu}\t${s.zone}\t지도 ${hex} α${data[i + 3]} → 흰 바탕 ${onWhite}\t색인 ${legend}\t${onWhite === legend ? '같음' : '다름'}`);
  }
}
main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message.replace(/key=[^&\s]+/gi, 'key=***') : 'error');
  process.exit(1);
});
