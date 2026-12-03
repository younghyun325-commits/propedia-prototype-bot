/**
 * P33 D-1 용도지역 색 확인(개발 중 1회, 저장소 밖으로 키를 내보내지 않음). 브이월드 범례이미지 API(GetLegendGraphic)로
 * 용도지역 WMS 레이어의 범례 그림을 docs/plan/P33-zoning-legend/(git 제외)에 받는다. 키 값은 출력하지 않는다.
 * 실행: npx tsx scripts/map/probe-zoning-legend.ts [레이어...]
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readEnvFile } from '../lib/env';

const OUT = path.join(ROOT, 'docs', 'plan', 'P33-zoning-legend');
async function main(): Promise<void> {
  const env = readEnvFile();
  const key = env.VWORLD_API_KEY;
  const domain = env.VWORLD_DOMAIN ?? '';
  if (!key) throw new Error('VWORLD_API_KEY가 없어요');
  fs.mkdirSync(OUT, { recursive: true });
  const layers = process.argv.slice(2).length ? process.argv.slice(2) : ['lt_c_uq111'];
  for (const layer of layers) {
    for (const fmt of ['png', 'xml'] as const) {
      const q = new URLSearchParams({ service: 'image', request: 'GetLegendGraphic', format: fmt, type: 'ALL', layer, style: layer, key, domain });
      const r = await fetch(`https://api.vworld.kr/req/image?${q}`);
      const buf = Buffer.from(await r.arrayBuffer());
      const ct = r.headers.get('content-type') ?? '';
      const file = path.join(OUT, `${layer}.${fmt === 'png' && ct.includes('image') ? 'png' : fmt === 'png' ? 'err.txt' : 'xml'}`);
      fs.writeFileSync(file, buf);
      console.log(`${layer} ${fmt}: HTTP ${r.status} ${ct} ${buf.length}B → ${path.relative(ROOT, file)}`);
    }
  }
}
main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message.replace(/key=[^&\s]+/gi, 'key=***') : 'error');
  process.exit(1);
});
