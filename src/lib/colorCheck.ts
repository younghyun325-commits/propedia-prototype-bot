/**
 * P33 B-5 색 검사기(순수 함수, 화면에서 쓰지 않음 — 표·테스트용). 계획서 3-5와 같은 방법:
 * - 색 차이 ΔE = OKLab 거리 × 100 (Björn Ottosson, sRGB → 선형 → LMS → 세제곱근 → Lab)
 * - 적록색약 = Machado·Oliveira·Fernandes(2009) 녹색약(deuteranomaly)·적색약(protanomaly) 심한 정도 1.0 행렬을 선형 RGB에 곱한 색.
 *   '색약 ΔE'는 둘 중 작은 값(더 헷갈리는 쪽). 계획서 3-5의 출발값을 낸 검사기는 저장소에 없어, 빨강↔초록이 4.1(계획서) 대신 4.0으로 나온다.
 * - 명암 대비 = WCAG 상대 휘도 비(src/config/colors.ts contrastRatio)
 * 반투명 색은 바탕 위에 겹친 결과 색(`over`)으로 잰다.
 */
import { contrastRatio } from '../config/colors';

type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`색 형식이 '#rrggbb'가 아니에요: ${hex}`);
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}
const toLin = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const fromLin = (v: number) => {
  const x = Math.max(0, Math.min(1, v));
  return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
};

export function oklab(hex: string): Rgb {
  const [r, g, b] = hexToRgb(hex).map(toLin) as Rgb;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
/** ΔE(OKLab × 100) */
export function deltaE(a: string, b: string): number {
  const [x, y] = [oklab(a), oklab(b)];
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

/** Machado 2009 deuteranomaly, severity 1.0 */
const DEUTAN: readonly Rgb[] = [
  [0.367322, 0.860646, -0.227968],
  [0.280085, 0.672501, 0.047413],
  [-0.01182, 0.04294, 0.968881],
];
/** Machado 2009 protanomaly, severity 1.0 */
const PROTAN: readonly Rgb[] = [
  [0.152286, 1.052583, -0.204868],
  [0.114503, 0.786281, 0.099216],
  [-0.003882, -0.048116, 1.051998],
];
function simulate(hex: string, m: readonly Rgb[]): string {
  const lin = hexToRgb(hex).map(toLin) as Rgb;
  const out = m.map((row) => row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]) as Rgb;
  return rgbToHex(out.map(fromLin) as Rgb);
}
/** 녹색약으로 본 색 */
export const deutan = (hex: string): string => simulate(hex, DEUTAN);
/** 적색약으로 본 색 */
export const protan = (hex: string): string => simulate(hex, PROTAN);
/** 적록색약으로 본 두 색의 ΔE(녹색약·적색약 중 작은 값) */
export function deltaECvd(a: string, b: string): number {
  return Math.min(deltaE(deutan(a), deutan(b)), deltaE(protan(a), protan(b)));
}

/** 반투명 색을 바탕 위에 겹친 결과(sRGB 값 기준 단순 겹침, 지도 그리기와 같음) */
export function over(fg: string, alpha: number, bg: string): string {
  const f = hexToRgb(fg);
  const b = hexToRgb(bg);
  return rgbToHex([0, 1, 2].map((i) => f[i]! * alpha + b[i]! * (1 - alpha)) as Rgb);
}

export { contrastRatio };
