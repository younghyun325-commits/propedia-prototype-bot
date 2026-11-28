/**
 * P60 §6 `npm run massing:overlay -- <사업 id> [--fixture]`: H-61 확인용 로컬 HTML(운영에 배포하지 않음, docs/review/massing-overlay/ — git 제외).
 *
 * 배경 지도 없이(브이월드 점검 K2 동안에도) 정비구역 경계·단지 필지 경계(complex-parcels.json)·모형 바닥·맞춘 점과 점별 오차(m)를 한 SVG에 그린다.
 * 원본 배치도(_sources/…, local_file)가 있으면 같은 변환으로 펴서 겹치고 투명도 슬라이더를 단다(그림은 로컬 파일 주소로만 가리킨다 — 복사·배포 안 함).
 * 핵심은 순수 함수 overlayHtml(입력 → HTML 글). 네트워크 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Poly } from '../future/geo';
import type { MassingFile } from '../../src/data/massing';
import { massingPaths, outFile, readYamlFile, zonesOf } from './io';
import { MassingYamlSchema, type MassingYaml } from './schema';
import { localFrame, solveGeoref, toLocal, type Georef } from './transform';

export const OVERLAY_NOTE_NO_BASEMAP = '배경 지도 없이 그렸어요(브이월드 점검 중) — 배경 복구 뒤 다시 찍기';

export interface OverlayInput {
  yaml: MassingYaml;
  file: MassingFile;
  zone: Poly[] | null;
  parcels: Poly[];
  /** 원본 그림 주소(file:///…) — 없으면 그림 없이 */
  imageHref: string | null;
  imageSize: [number, number] | null;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function overlayHtml(inp: OverlayInput): string {
  const g: Georef = solveGeoref(inp.yaml.georef.control_points, inp.yaml.georef.transform);
  const frame = g.frame;
  const loc = (p: readonly number[]) => toLocal(frame, [p[0]!, p[1]!]);
  const polysLocal = (ps: readonly Poly[]) => ps.map((p) => p.map((r) => r.map(loc)));
  const zoneL = polysLocal(inp.zone ?? []);
  const bldL = inp.file.features.map((f) => ({ p: f.properties, rings: (f.geometry.coordinates as number[][][]).map((r) => r.map(loc)) }));
  const ptsL = inp.yaml.georef.control_points.map((c) => loc(c.lnglat));
  const all = [...zoneL.flat(2), ...bldL.flatMap((b) => b.rings.flat()), ...ptsL];
  const minX = Math.min(...all.map((q) => q[0]!)) - 30;
  const maxX = Math.max(...all.map((q) => q[0]!)) + 30;
  const minY = Math.min(...all.map((q) => q[1]!)) - 30;
  const maxY = Math.max(...all.map((q) => q[1]!)) + 30;
  const W = 1000;
  const k = W / (maxX - minX);
  const H = Math.round((maxY - minY) * k);
  const sx = (q: readonly number[]) => ((q[0]! - minX) * k).toFixed(1);
  const sy = (q: readonly number[]) => ((maxY - q[1]!) * k).toFixed(1);
  const path_ = (rings: number[][][]) => rings.map((r) => `M${r.map((q) => `${sx(q)},${sy(q)}`).join('L')}Z`).join('');
  const parcelsL = polysLocal(inp.parcels).filter((p) => p.flat().some((q) => q[0]! > minX && q[0]! < maxX && q[1]! > minY && q[1]! < maxY));
  const [a, b, c, d, e, f] = g.mat;
  // 그림 픽셀(x, y) → 화면: 지역 m = mat·(x, −y), 화면 = ((X − minX)k, (maxY − Y)k)
  const img =
    inp.imageHref && inp.imageSize
      ? `<image id="src" href="${esc(inp.imageHref)}" width="${inp.imageSize[0]}" height="${inp.imageSize[1]}" opacity="0.5" transform="matrix(${k * a} ${-k * d} ${-k * b} ${k * e} ${k * (c - minX)} ${k * (maxY - f)})"/>`
      : '';
  const color = (src: string) => (src === 'notice' ? '#0b6fc6' : src === 'site_plan' ? '#1f8a4c' : src === 'rendering_estimate' ? '#7a5af8' : '#8a8f98');
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><title>계획 모형 겹쳐 보기 — ${esc(inp.yaml.project)}</title>
<style>body{font:14px system-ui,sans-serif;margin:16px;color:#1f2328}svg{border:1px solid #ccd;background:#f6f7f8}table{border-collapse:collapse;margin-top:8px}td,th{border:1px solid #dde;padding:2px 6px;text-align:left}</style>
<h1 style="font-size:18px">${esc(inp.yaml.project)} 계획 모형 겹쳐 보기(H-61 확인용, 배포 안 함)</h1>
<p>${OVERLAY_NOTE_NO_BASEMAP}. 변환 ${g.transform} · 오차(rms) ${g.rms_m}m · 맞춘 점 ${ptsL.length}개 · 동 ${bldL.length}개 · ${inp.file.confirmed ? '확인됨' : '추정·확인 전'}</p>
${img ? '<label>원본 배치도 투명도 <input id="op" type="range" min="0" max="1" step="0.05" value="0.5"></label>' : '<p>원본 배치도 파일이 없어 그림 없이 그렸어요.</p>'}
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" data-testid="overlay">
${img}
<g fill="none" stroke="#9aa3ad" stroke-width="0.8">${parcelsL.map((p) => `<path d="${path_(p)}"/>`).join('')}</g>
<g fill="none" stroke="#e5484d" stroke-width="2" stroke-dasharray="6 4">${zoneL.map((p) => `<path d="${path_(p)}"/>`).join('')}</g>
<g>${bldL.map((x) => `<path d="${path_(x.rings)}" fill="${color(x.p.floors_source)}" fill-opacity="0.35" stroke="${color(x.p.floors_source)}" stroke-width="1.5"><title>${esc(x.p.id)}동 · ${x.p.floors}층(${x.p.floors_source})</title></path>`).join('')}</g>
<g>${ptsL.map((q, i) => `<circle cx="${sx(q)}" cy="${sy(q)}" r="5" fill="#ffb224" stroke="#1f2328"/><text x="${(Number(sx(q)) + 7).toFixed(1)}" y="${(Number(sy(q)) - 7).toFixed(1)}" font-size="12">${i + 1} · ${g.residuals_m[i]}m</text>`).join('')}</g>
</svg>
<table><tr><th>점</th><th>메모</th><th>오차(m)</th></tr>${inp.yaml.georef.control_points.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.note ?? '')}</td><td>${g.residuals_m[i]}</td></tr>`).join('')}</table>
<p>범례: 빨간 점선 = 정비구역 경계 · 회색 선 = 단지 필지 경계 · 파랑 = 고시 층수 · 보라 = 조감도로 어림 · 회색 = 층수 자료 없음 · 노랑 점 = 맞춘 점</p>
<script>const r=document.getElementById('op');if(r)r.oninput=()=>document.getElementById('src').setAttribute('opacity',r.value)</script>
</html>
`;
}

/** 축척 확인용: 지역 평면 원점(테스트) */
export const overlayFrame = (yaml: MassingYaml) => localFrame(yaml.georef.control_points.map((c) => c.lnglat));

function pngSize(f: string): [number, number] | null {
  try {
    const b = fs.readFileSync(f);
    if (b[0] === 0x89 && b[1] === 0x50) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  } catch {
    return null;
  }
  return null;
}

function main(): void {
  const argv = process.argv.slice(2);
  const id = argv.find((x) => !x.startsWith('--'));
  const fixture = argv.includes('--fixture');
  if (!id) {
    console.log('사용법: npm run massing:overlay -- <사업 id> [--fixture]');
    process.exit(1);
  }
  const root = process.cwd();
  const p = massingPaths(root, fixture);
  const yaml = MassingYamlSchema.parse(readYamlFile(path.join(p.srcDir, `${id}.yaml`)));
  const file = JSON.parse(fs.readFileSync(outFile(p, id), 'utf8')) as MassingFile;
  const zone = zonesOf(p).get(id) ?? null;
  const parcelsJ = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'gangnam', 'complex-parcels.json'), 'utf8')) as {
    features: { geometry: { type: string; coordinates: unknown } }[];
  };
  const parcels = parcelsJ.features.flatMap((ft) => (ft.geometry.type === 'MultiPolygon' ? (ft.geometry.coordinates as Poly[]) : ft.geometry.type === 'Polygon' ? [ft.geometry.coordinates as Poly] : []));
  const src = yaml.sources.find((s) => s.id === yaml.georef.source);
  const local = src?.local_file ? path.join(p.srcDir, src.local_file) : null;
  const has = !!local && fs.existsSync(local);
  const html = overlayHtml({ yaml, file, zone, parcels, imageHref: has ? pathToFileURL(local!).href : null, imageSize: has ? pngSize(local!) : null });
  const out = path.join(root, 'docs', 'review', 'massing-overlay', `${id}.html`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  console.log(`massing:overlay: ${path.relative(root, out)} (원본 그림 ${has ? '있음' : '없음'}, git 제외)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
