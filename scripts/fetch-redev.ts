/**
 * DS5-4 A `npm run fetch:redev` — 서울 열린데이터광장 OA-22856 "서울시 정비사업 추진현황"(이용허락범위 제한 없음, 키 없음)의
 * 가장 최근 xlsx 하나를 data-src/raw/redev/(git 제외)에 받는다. 호출 = 데이터셋 페이지 1번 + 파일 1~3번(infSeq 후보를 차례로).
 * verify·build·CI 밖(사람이 돌림). 받은 뒤 `npm run build:redev`. 받은 기록은 docs/data/SOURCES.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const REDEV_DATASET = {
  id: 'OA-22856',
  title: '서울시 정비사업 추진현황(서울 열린데이터광장)',
  page_url: 'https://data.seoul.go.kr/dataList/OA-22856/F/1/datasetView.do',
  license: '이용허락범위 제한 없음',
} as const;
export const REDEV_RAW_DIR = (root: string) => path.join(root, 'data-src', 'raw', 'redev');
const DOWNLOAD_URL = 'https://datafile.seoul.go.kr/bigfile/iot/inf/nio_download.do?&useCache=false';
const UA = 'Mozilla/5.0 (propedia data script)';

/** 페이지 HTML → 파일 목록 [{seq, title}](제목의 "(YY년 M월기준)"이 가장 늦은 것이 먼저) */
export function parseRedevFiles(html: string): { seq: string; title: string; ym: number }[] {
  const out = new Map<string, { seq: string; title: string; ym: number }>();
  const re = /title="([^"]*정비사업 추진현황[^"]*\.xlsx)"[^>]*downloadFile\('(\d+)'\)|downloadFile\('(\d+)'\);?"?\s*title="([^"]*정비사업 추진현황[^"]*\.xlsx)"/g;
  for (const m of html.matchAll(re)) {
    const title = (m[1] ?? m[4])!;
    const seq = (m[2] ?? m[3])!;
    const ym = /\((\d{2})년\s*(\d{1,2})월/.exec(title);
    out.set(seq, { seq, title, ym: ym ? Number(ym[1]) * 100 + Number(ym[2]) : 0 });
  }
  return [...out.values()].sort((a, b) => b.ym - a.ym || Number(b.seq) - Number(a.seq));
}
export const infSeqCandidates = (html: string): string[] => [...new Set([...html.matchAll(/name="infSeq"\s+value="(\d+)"/g)].map((m) => m[1]!)), '1', '2', '3', '4'].filter((v, i, a) => a.indexOf(v) === i);

async function main(): Promise<void> {
  const root = process.cwd();
  const page = await fetch(REDEV_DATASET.page_url, { headers: { 'user-agent': UA } });
  if (!page.ok) throw new Error(`데이터셋 페이지 HTTP ${page.status}`);
  const html = await page.text();
  const files = parseRedevFiles(html);
  if (!files.length) throw new Error('파일 목록을 찾지 못했어요(페이지 모양이 바뀌었을 수 있어요)');
  const f = files[0]!;
  for (const infSeq of infSeqCandidates(html)) {
    const r = await fetch(DOWNLOAD_URL, {
      method: 'POST',
      headers: { 'user-agent': UA, 'content-type': 'application/x-www-form-urlencoded', referer: REDEV_DATASET.page_url },
      body: new URLSearchParams({ infId: REDEV_DATASET.id, seq: f.seq, infSeq, seqNo: '' }).toString(),
    });
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf[0] !== 0x50 || buf[1] !== 0x4b) continue; // xlsx(zip) 아님 — 다음 후보
    const dir = REDEV_RAW_DIR(root);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'redev.xlsx'), buf);
    const meta = { title: f.title, seq: f.seq, infSeq, fetched_at: new Date().toISOString(), bytes: buf.length, sha256: createHash('sha256').update(buf).digest('hex') };
    fs.writeFileSync(path.join(dir, 'redev.meta.json'), JSON.stringify(meta, null, 2) + '\n');
    console.log(`fetch:redev 받음: ${f.title} · ${buf.length.toLocaleString()}바이트 · sha256 ${meta.sha256.slice(0, 16)}…`);
    return;
  }
  throw new Error('파일을 받지 못했어요(모든 infSeq 후보가 xlsx가 아님)');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(path.join(process.cwd(), 'scripts', 'fetch-redev.ts')))
  main().catch((e: unknown) => {
    console.error(`fetch:redev 실패: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  });
