/**
 * P36 C-1 고시 PDF → 쪽별 줄(pdfjs-dist legacy 빌드, Node). 외부 AI API·OCR 없음.
 * 한글 글꼴을 읽으려고 cMapUrl(node_modules/pdfjs-dist/cmaps/)·cMapPacked·standardFontDataUrl을 늘 준다.
 * 줄 만들기: 글자 조각을 y 좌표로 묶고(글자 크기의 절반 안이면 같은 줄) x 순서로 잇는다. 조각 사이 틈이 글자 크기의 25%보다 크면 띄어 쓴다.
 * 숫자가 조각으로 갈라진 경우(예: '3' '5' '층')는 틈이 글자 크기의 60% 안이면 붙인다(joinFragments, 순수).
 * 글자(공백 제외)가 SCAN_CHAR_MIN보다 적은 쪽은 스캔본으로 본다(글자를 뽑지 않음 — OCR은 하지 않는다).
 */
import path from 'node:path';
import { createRequire } from 'node:module';

export const SCAN_CHAR_MIN = 20;
export const SPACE_GAP = 0.25;
export const DIGIT_JOIN_GAP = 0.6;
export const SAME_LINE = 0.5;

export interface Fragment {
  str: string;
  x: number;
  y: number;
  width: number;
  size: number;
}
export interface PageText {
  page: number;
  lines: string[];
  chars: number;
  scanned: boolean;
}

const JOIN_AFTER_DIGIT = /^[\d,.%층㎡]|^세대|^m(?![a-z])/;

/**
 * 줄 글자 안에서 단위(층·%·세대·㎡·m) 바로 앞 숫자가 띄어져 있으면 붙인다('3 5층' → '35층').
 * pdfjs가 가까운 조각을 스스로 한 조각으로 합치며 공백을 넣는 경우가 있어 조각 잇기(joinLine)만으로는 부족하다.
 */
export function joinSplitDigits(line: string): string {
  return line.replace(/(\d) (?=[\d ]*\d\s?(?:층|%|세대|㎡|m²|m(?![a-zA-Z²2])))/g, '$1');
}

/** 한 줄 안의 조각(x 순서)을 잇는다 */
export function joinLine(frags: readonly Fragment[]): string {
  const s = [...frags].sort((a, b) => a.x - b.x);
  let out = '';
  let prevEnd: number | null = null;
  for (const f of s) {
    if (!f.str) continue;
    if (prevEnd !== null) {
      const gap = f.x - prevEnd;
      const digitJoin = /\d$/.test(out) && JOIN_AFTER_DIGIT.test(f.str.trimStart()) && gap < DIGIT_JOIN_GAP * f.size;
      if (!digitJoin && gap > SPACE_GAP * f.size && !out.endsWith(' ') && !f.str.startsWith(' ')) out += ' ';
      out += digitJoin ? f.str.trimStart() : f.str;
    } else out += f.str;
    prevEnd = f.x + f.width;
  }
  return joinSplitDigits(out.replace(/\s+/g, ' ').trim());
}

/** 조각 → 줄(위에서 아래로) */
export function linesOf(frags: readonly Fragment[]): string[] {
  const rows: { y: number; size: number; frags: Fragment[] }[] = [];
  for (const f of frags) {
    if (!f.str.trim()) continue;
    const row = rows.find((r) => Math.abs(r.y - f.y) <= SAME_LINE * Math.max(r.size, f.size));
    if (row) row.frags.push(f);
    else rows.push({ y: f.y, size: f.size, frags: [f] });
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map((r) => joinLine(r.frags))
    .filter((l) => l.length > 0);
}

export function pageTextOf(page: number, frags: readonly Fragment[]): PageText {
  const lines = linesOf(frags);
  const chars = lines.join('').replace(/\s/g, '').length;
  return { page, lines: chars < SCAN_CHAR_MIN ? [] : lines, chars, scanned: chars < SCAN_CHAR_MIN };
}

/** pdfjs 자원 폴더(끝에 / 붙음) */
function pdfjsDir(sub: string): string {
  const req = createRequire(import.meta.url);
  const pkg = path.dirname(req.resolve('pdfjs-dist/package.json'));
  return `${path.join(pkg, sub).split(path.sep).join('/')}/`;
}

/** PDF 바이트 → 쪽별 줄 */
export async function extractPdfText(data: Uint8Array): Promise<PageText[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({
    data: new Uint8Array(data),
    cMapUrl: pdfjsDir('cmaps'),
    cMapPacked: true,
    standardFontDataUrl: pdfjsDir('standard_fonts'),
    useSystemFonts: false,
    disableFontFace: true,
    verbosity: 0,
  });
  const out: PageText[] = [];
  try {
    const doc = await task.promise;
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const frags: Fragment[] = [];
      for (const it of tc.items) {
        if (!('str' in it)) continue;
        const t = it.transform as number[];
        frags.push({ str: it.str, x: t[4]!, y: t[5]!, width: it.width, size: Math.hypot(t[2]!, t[3]!) || it.height || 10 });
      }
      out.push(pageTextOf(p, frags));
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
  return out;
}
