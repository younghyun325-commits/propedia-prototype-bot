/**
 * DS10 S13(보충 3 #11) MCP 20문항 비교 — 같은 20개 질문(조건 5가지 × 단지 4곳)을
 *  - 사이트 쪽: `/list` 화면이 쓰는 길 그대로(useListupResult와 같은 listupRun 인자 → 지도 점 색 fitPinFeatures · 카드 n/m matchOf · 카드 가격 priceView, 돈 없음)
 *  - MCP 쪽: 운영(또는 지정한) 주소의 `/api/mcp` get_complex {id, fields} 기본 응답의 site_view
 * 로 계산해 색·n/m·가격이 같은지 표로 docs/review/MCP_20Q.md에 쓴다. 기본 응답 크기도 함께(20개 운영 응답 + 931곳 로컬 같은 코드).
 * 조건은 돈이 없는 칸만(MCP는 돈 칸을 받지 않음 — D67) — 사이트도 같은 조건을 확인된 값으로 넣고 예산 없이 비교한다.
 * 쓰는 법: `npx tsx scripts/review/mcp20q.ts [<주소>]`(기본 운영 주소). verify 밖(네트워크).
 */
import fs from 'node:fs';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { profileToFormValue, type LinkEntry } from '../../src/domain/conditionLink';
import { linkEntriesToConfirmedIntake } from '../../src/domain/linkIntake';
import { listupRun } from '../../src/engine/listup/run';
import { fitPinFeatures } from '../../src/app/v2/list/fitMapModel';
import { hasPermit, matchOf } from '../../src/app/v2/list/listV2Model';
import { priceView } from '../../src/app/v2/list/priceView';
import type { MasterRow } from '../../src/data/complexMaster';
import { loadListupData } from '../listup/loadData';
import { inProcessClient, structured } from '../mcp/inProcess';
import { readLocalData } from '../mcp/appCount';

const ROOT = process.cwd();
const BASE = (process.argv[2] ?? 'https://propedia-prototype-bot.vercel.app').replace(/\/+$/, '');

/** 조건 5가지(링크 항목 — 돈 칸 없음) */
const CONDS: { name: string; entries: Record<string, LinkEntry> }[] = [
  { name: '바로 살 집 · 아파트 · 30평대', entries: { 'listing.use': { value: 'live', s: 'said' }, 'listing.assetTypes': { value: ['apartment'], s: 'said' }, 'regions.band': { value: ['30'], s: 'said' } } },
  { name: '바로 살 집 · 아파트 · 20평대 · 역 가까움(꼭)', entries: { 'listing.use': { value: 'live', s: 'said' }, 'listing.assetTypes': { value: ['apartment'], s: 'said' }, 'regions.band': { value: ['20'], s: 'said' }, 'pref.station_near': { value: { selected: true, level: 'must' }, s: 'said' } } },
  { name: '전세 놓기 · 아파트 · 30~40평대', entries: { 'listing.use': { value: 'jeonse', s: 'said' }, 'listing.assetTypes': { value: ['apartment'], s: 'said' }, 'regions.band': { value: ['30', '40'], s: 'said' } } },
  { name: '바로 살 집 · 아파트 · 30평대 · 신축(꼭)', entries: { 'listing.use': { value: 'live', s: 'said' }, 'listing.assetTypes': { value: ['apartment'], s: 'said' }, 'regions.band': { value: ['30'], s: 'said' }, 'pref.new_5y': { value: { selected: true, level: 'must' }, s: 'said' } } },
  { name: '바로 살 집 · 오피스텔', entries: { 'listing.use': { value: 'live', s: 'said' }, 'listing.assetTypes': { value: ['officetel'], s: 'said' } } },
];
/** 단지 4곳 = 조건마다 남은 단지 앞 2곳 + 빠진 단지 앞 1곳 + 은마(늘) — 조건마다 고르기 때문에 정해진 순서(마스터 순서) */
const EUNMA = 'kapt:A13583507';

const formFields = (e: Record<string, LinkEntry>) => Object.fromEntries(Object.entries(e).map(([k, x]) => [k, { value: profileToFormValue(k, x.value), basis: 'said' }]));

interface Side {
  color: string;
  nm: string;
  price: string;
}
type SiteViewOut = { site_view?: { color: string; match: { text: string } | null; recent_price: { text: string } | null } };

function siteSide(entries: Record<string, LinkEntry>, today: string) {
  const data = loadListupData(ROOT);
  const fields = linkEntriesToConfirmedIntake(entries, `${today}T00:00:00.000Z`);
  // `/list` useListupResult와 같은 인자(돈 없음)
  const r = listupRun({ fields, money: null }, data, { enable: [], relaxScope: { basis: 'known_fit' } });
  const rows = new Map<string, MasterRow>(data.master.complexes.map((c) => [c.cx_id, c]));
  const pins = fitPinFeatures(r.items, r.excluded, rows, null, hasPermit, data.master.built_at);
  const colorOf = new Map(pins.features.map((f) => [f.properties.cx, f.properties.color]));
  const view = (id: string): Side | null => {
    const item = r.items.find((x) => x.cx_id === id);
    const ex = item ? null : r.excluded.find((x) => x.cx_id === id);
    if (!item && !ex) return null;
    const m = item ? matchOf(item) : null;
    const pv = priceView(rows.get(id), item?.fitAreas ?? []);
    return { color: colorOf.get(id) ?? '(지도 점 없음)', nm: m && m.total > 0 ? m.text : '—', price: pv.main ?? '—' };
  };
  // 앞 2곳 · 빠진 1곳 · 은마, 겹치면 그다음 남은·빠진 단지로 채워 늘 4곳
  const order = [r.items[0], r.items[1], r.excluded[0], { cx_id: EUNMA }, r.items[2], r.items[3], r.excluded[1], r.excluded[2]].filter(Boolean).map((x) => x!.cx_id);
  const picks = [...new Set(order)].slice(0, 4);
  return { view, picks, name: (id: string) => rows.get(id)?.name ?? id };
}

async function main() {
  const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
  const client = new Client({ name: 'propedia-mcp-20q', version: '0.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/api/mcp`)));
  const rows: string[] = [];
  const sizes: number[] = [];
  let same = 0;
  let n = 0;
  for (const c of CONDS) {
    const s = siteSide(c.entries, today);
    for (const id of s.picks) {
      n += 1;
      const res = await client.callTool({ name: 'get_complex', arguments: { id, fields: formFields(c.entries) } });
      const text = (res.content as { type: string; text?: string }[] | undefined)?.find((x) => x.type === 'text')?.text ?? '';
      sizes.push(Buffer.byteLength(text, 'utf8'));
      const sv = structured<SiteViewOut>(res).site_view;
      const mcp: Side = sv ? { color: sv.color, nm: sv.match?.text ?? '—', price: sv.recent_price?.text ?? '—' } : { color: '(없음)', nm: '(없음)', price: '(없음)' };
      const site = s.view(id) ?? { color: '(없음)', nm: '(없음)', price: '(없음)' };
      const eq = (a: string, b: string) => (a === b ? '같음' : '다름');
      const all = site.color === mcp.color && site.nm === mcp.nm && site.price === mcp.price;
      if (all) same += 1;
      rows.push(`| ${n} | ${c.name} | ${s.name(id)} | ${site.color} / ${mcp.color} · ${eq(site.color, mcp.color)} | ${site.nm} / ${mcp.nm} · ${eq(site.nm, mcp.nm)} | ${site.price} / ${mcp.price} · ${eq(site.price, mcp.price)} |`);
    }
  }
  await client.close();
  // 기본 응답 크기 — 931곳은 같은 코드를 포트 없이(로컬 자료) 부름
  const localData = await readLocalData(ROOT, today);
  const local = await inProcessClient({ loadData: async () => localData, log: () => {} });
  const all: number[] = [];
  const ids = loadListupData(ROOT).master.complexes.map((c) => c.cx_id);
  for (const id of ids) {
    const res = await local.callTool({ name: 'get_complex', arguments: { id } });
    const text = (res.content as { type: string; text?: string }[] | undefined)?.find((x) => x.type === 'text')?.text ?? '';
    all.push(Buffer.byteLength(text, 'utf8'));
  }
  await local.close();
  const kb = (b: number) => (b / 1024).toFixed(1);
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const md = [
    '# MCP 20문항 비교 (DS10 S13 — 보충 3 #11)',
    '',
    `사이트 쪽 = \`/list\` 화면과 같은 계산 길(리스트업 엔진 → 지도 점 색 fitPinFeatures · 카드 n/m matchOf · 카드 가격 priceView, 돈 없음). MCP 쪽 = \`${BASE}/api/mcp\` get_complex {id, fields} 기본 응답의 site_view. 조건은 돈 없는 칸만(MCP는 돈 칸을 받지 않음).`,
    `다시 만들기: \`npx tsx scripts/review/mcp20q.ts [<주소>]\` (네트워크 · verify 밖). 잰 날: ${today}.`,
    '',
    `**결과: 20문항 중 ${same}문항 색·n/m·가격 모두 같음.** 각 칸은 "사이트 / MCP · 같음|다름".`,
    '',
    '| # | 조건 | 단지 | 색 | n/m | 가격 |',
    '|---:|---|---|---|---|---|',
    ...rows,
    '',
    '## get_complex 기본 응답 크기(목표 4KB · 상한 8KB)',
    '',
    `| 범위 | 개수 | 평균 | 최대 |`,
    '|---|---:|---:|---:|',
    `| 운영 20문항(조건 있음) | ${sizes.length} | ${kb(avg(sizes))}KB | ${kb(Math.max(...sizes))}KB |`,
    `| 931곳 전부(조건 없음, 같은 코드·로컬 자료) | ${all.length} | ${kb(avg(all))}KB | ${kb(Math.max(...all))}KB |`,
    '',
  ];
  fs.writeFileSync(path.join(ROOT, 'docs', 'review', 'MCP_20Q.md'), md.join('\n'));
  console.log(`MCP 20문항: 같음 ${same}/${n} · 운영 평균 ${kb(avg(sizes))}KB 최대 ${kb(Math.max(...sizes))}KB · 931곳 평균 ${kb(avg(all))}KB 최대 ${kb(Math.max(...all))}KB`);
  if (same !== n) process.exitCode = 1;
}

void main();
