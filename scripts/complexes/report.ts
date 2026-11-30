/**
 * A03 C 매칭 보고서(docs/data/COMPLEX_MATCH.md 자동 생성 부분) — 순수 함수. 파일 쓰기는 report-match.ts.
 * 연결 수 · 실패 목록 · 애매함 목록(이름만 같음·후보 여러 개·법정동+이름으로만 이은 기존 연결) · 좌표 없는 단지 · 골드셋 53개.
 */
import type { ComplexMasterFile, MasterRow } from '../../src/data/complexMaster';
import type { NameAlias } from '../gangnam/names';
import { normalizeName } from '../gangnam/names';

export interface GoldItem {
  apt_seq: string;
  trade_name: string;
  kapt_name: string;
  kapt_code: string;
  match_method: string;
  human_checked: boolean | null;
}
export interface UnmatchedRow {
  apt_seq: string;
  names: string[];
  bjd_code: string;
  complex_id: string;
  candidates: string[];
  reason: string;
}
export interface ReportInputs {
  master: ComplexMasterFile;
  /** K-apt 단지 목록(fetch:complexes — 236) */
  kaptList: { kapt_code: string; name: string; kapt_type: string | null }[];
  /** 기존 P5 매칭의 연결 방법(complexes.json match_methods) */
  matchMethods: Record<string, string[]>;
  /** 오피스텔 실거래·전월세 건수(36개월) */
  officetelCounts: Record<string, number>;
  unmatched: UnmatchedRow[];
  gold: GoldItem[];
  nameRules: readonly NameAlias[];
}

export interface MatchStats {
  type: 'apt' | 'officetel';
  total: number;
  kapt: number;
  trades: number;
  area: number;
  center: number;
  est: number;
  households: number;
  parking: number;
  idAndEst: number;
}

export function hasEstRange(r: MasterRow): boolean {
  return !!r.summary.est && Object.values(r.summary.est).some((v) => v.low !== null && v.high !== null);
}

export function statsOf(inp: ReportInputs, type: 'apt' | 'officetel'): MatchStats {
  const rows = inp.master.complexes.filter((r) => r.type === type && !r.retired);
  const trades = (r: MasterRow) => (type === 'apt' ? r.trade_keys.apt_seqs.length > 0 : (inp.officetelCounts[r.cx_id] ?? 0) > 0);
  return {
    type,
    total: rows.length,
    kapt: rows.filter((r) => r.kapt_code).length,
    trades: rows.filter(trades).length,
    area: rows.filter((r) => r.area_source).length,
    center: rows.filter((r) => r.center).length,
    est: rows.filter(hasEstRange).length,
    households: rows.filter((r) => r.households !== null).length,
    parking: rows.filter((r) => r.parking !== null).length,
    idAndEst: rows.filter((r) => r.cx_id && hasEstRange(r)).length,
  };
}

export interface Ambiguous {
  kind: 'name_only' | 'many_candidates' | 'bjd_name_link';
  cx_id: string;
  name: string;
  detail: string;
}

/** 애매함: 자동으로 잇지 않은 것(이름만 같음·후보 여러 개)과 기존 연결 중 법정동+이름으로만 이은 것 */
export function ambiguousOf(inp: ReportInputs): Ambiguous[] {
  const out: Ambiguous[] = [];
  const apt = inp.master.complexes.filter((r) => r.type === 'apt' && !r.retired);
  const kaptRows = apt.filter((r) => r.kapt_code);
  const norm = (s: string) => normalizeName(s, inp.nameRules);
  const byDongName = new Map<string, MasterRow[]>();
  for (const k of kaptRows) {
    const key = `${k.bjd_code}|${norm(k.name)}`;
    byDongName.set(key, [...(byDongName.get(key) ?? []), k]);
  }
  for (const r of apt) {
    if (r.kapt_code) continue;
    const names = new Set([r.name, ...r.aliases].map(norm).filter(Boolean));
    const hits = [...names].flatMap((n) => byDongName.get(`${r.bjd_code}|${n}`) ?? []);
    const uniq = [...new Map(hits.map((h) => [h.cx_id, h])).values()];
    if (uniq.length) out.push({ kind: 'name_only', cx_id: r.cx_id, name: r.name, detail: `같은 법정동·같은 정규화 이름의 K-apt 단지: ${uniq.map((h) => `${h.name}(${h.cx_id})`).join(', ')} — PNU·지번이 달라 잇지 않음` });
  }
  for (const u of inp.unmatched) {
    if (u.candidates.length < 2) continue;
    out.push({ kind: 'many_candidates', cx_id: u.complex_id, name: u.names[0] ?? u.apt_seq, detail: `K-apt 후보 ${u.candidates.length}개(${u.candidates.join(', ')}) — ${u.reason}` });
  }
  for (const r of kaptRows) {
    const m = inp.matchMethods[r.cx_id] ?? [];
    if (m.length && m.every((x) => x === 'bjd_name'))
      out.push({ kind: 'bjd_name_link', cx_id: r.cx_id, name: r.name, detail: `기존 매칭(P5)이 법정동+이름으로만 이었어요(실거래 ${r.trade_keys.apt_seqs.join(', ')}) — 사람 확인 필요` });
  }
  return out.sort((a, b) => (a.kind === b.kind ? (a.cx_id < b.cx_id ? -1 : 1) : a.kind < b.kind ? -1 : 1));
}

export interface GoldResult {
  item: GoldItem;
  ok: boolean;
  cx_id: string | null;
  reason: string;
}
export function goldResults(inp: ReportInputs): GoldResult[] {
  const rows = inp.master.complexes.filter((r) => !r.retired);
  const kaptIds = new Set(inp.kaptList.map((k) => k.kapt_code));
  return inp.gold.map((g) => {
    const byKapt = rows.find((r) => r.kapt_code === g.kapt_code) ?? null;
    const bySeq = rows.find((r) => r.trade_keys.apt_seqs.includes(g.apt_seq)) ?? null;
    if (byKapt && bySeq && byKapt.cx_id === bySeq.cx_id) return { item: g, ok: true, cx_id: byKapt.cx_id, reason: `연결(${g.match_method})` };
    if (byKapt && bySeq) return { item: g, ok: false, cx_id: bySeq.cx_id, reason: `실패: 실거래 ${g.apt_seq}가 다른 단지(${bySeq.cx_id})에 있어요` };
    if (byKapt) return { item: g, ok: false, cx_id: byKapt.cx_id, reason: `실패: K-apt 단지는 있지만 실거래 ${g.apt_seq}가 어느 단지에도 없어요` };
    if (!kaptIds.has(g.kapt_code)) return { item: g, ok: false, cx_id: bySeq?.cx_id ?? null, reason: 'K-apt 목록에 없는 코드' };
    const k = inp.kaptList.find((x) => x.kapt_code === g.kapt_code);
    return { item: g, ok: false, cx_id: bySeq?.cx_id ?? null, reason: `실패: K-apt 단지가 마스터에 없어요(분류 '${k?.kapt_type ?? ''}' — 아파트·주상복합만 넣음)` };
  });
}

const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : '-');

export function reportMarkdown(inp: ReportInputs): string {
  const L: string[] = [];
  const st = [statsOf(inp, 'apt'), statsOf(inp, 'officetel')];
  L.push(`자료 기준: 마스터 built_at ${inp.master.built_at} · 생성 명령 \`npm run report:complex-match\`(손으로 고치지 않음)`, '');
  L.push('### 연결 수', '', '| 구분 | 전체 | K-apt 연결 | 실거래 연결 | 2D 영역 | 좌표 있음 | 추정 범위 있음 | 세대수 있음 | 주차 있음 |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const s of st) {
    const n = (v: number) => `${v} (${pct(v, s.total)})`;
    L.push(`| ${s.type === 'apt' ? '아파트' : '오피스텔'} | ${s.total} | ${n(s.kapt)} | ${n(s.trades)} | ${n(s.area)} | ${n(s.center)} | ${n(s.est)} | ${n(s.households)} | ${n(s.parking)} |`);
  }
  L.push('', `- 아파트 중 id + 추정 범위가 있는 비율: ${st[0]!.idAndEst}/${st[0]!.total} = ${pct(st[0]!.idAndEst, st[0]!.total)}`);
  L.push(`- 오피스텔 실거래 연결 비율: ${st[1]!.trades}/${st[1]!.total} = ${pct(st[1]!.trades, st[1]!.total)}`, '');

  const masterKapt = new Set(inp.master.complexes.map((r) => r.kapt_code).filter(Boolean));
  const notIn = inp.kaptList.filter((k) => !masterKapt.has(k.kapt_code));
  const noTrade = inp.master.complexes.filter((r) => r.type === 'apt' && r.kapt_code && !r.trade_keys.apt_seqs.length);
  L.push('### 실패 목록', '', `K-apt 목록 ${inp.kaptList.length}곳 중 마스터에 없는 단지 ${notIn.length}곳(분류가 아파트·주상복합이 아님 — P5.2 범위 결정):`, '');
  L.push('| 단지명 | K-apt 코드 | 이유 |', '|---|---|---|');
  for (const k of notIn) L.push(`| ${k.name} | ${k.kapt_code} | 분류 '${k.kapt_type || '빈 값'}' |`);
  L.push('', `K-apt 단지인데 실거래(36개월)와 이어지지 않은 단지 ${noTrade.length}곳(거래가 없거나 실거래 일련번호를 못 이음):`, '');
  L.push('| 단지명 | id |', '|---|---|');
  for (const r of noTrade) L.push(`| ${r.name} | ${r.cx_id} |`);

  const amb = ambiguousOf(inp);
  const kinds: [Ambiguous['kind'], string][] = [
    ['name_only', '이름만 같음(자동으로 잇지 않음)'],
    ['many_candidates', '후보 여러 개(자동으로 잇지 않음)'],
    ['bjd_name_link', '기존 연결 중 법정동+이름으로만 이은 것(P5, 마스터는 그대로 씀)'],
  ];
  L.push('', `### 애매함 목록(${amb.length}건)`, '');
  for (const [k, title] of kinds) {
    const xs = amb.filter((a) => a.kind === k);
    L.push(`#### ${title} — ${xs.length}건`, '', '| 단지명 | id | 내용 |', '|---|---|---|');
    for (const a of xs) L.push(`| ${a.name} | ${a.cx_id} | ${a.detail} |`);
    L.push('');
  }

  const noCenter = inp.master.complexes.filter((r) => !r.retired && !r.center);
  L.push(`### 좌표 없는 단지(${noCenter.length}곳 — 아파트 ${noCenter.filter((r) => r.type === 'apt').length} · 오피스텔 ${noCenter.filter((r) => r.type === 'officetel').length})`, '');
  L.push('대표점은 원본 지도 단지 대표점(필지 경계) 또는 GIS 건물 중심점만 쓴다(지오코더 없음). 둘 다 없는 단지:', '', '| 단지명 | id | 법정동 | 대표 지번 |', '|---|---|---|---|');
  for (const r of noCenter) L.push(`| ${r.name} | ${r.cx_id} | ${r.dong_name} | ${r.jibun ?? '없음'} |`);

  const gold = goldResults(inp);
  const okN = gold.filter((g) => g.ok).length;
  L.push('', `### 골드셋 ${gold.length}개(evals/goldset/complexes.yaml — human_checked가 모두 null이라 **사람 확인 전**, H-10)`, '');
  L.push(`연결 ${okN} · 실패 ${gold.length - okN}`, '', '| 실거래 이름 | aptSeq | K-apt 이름 | K-apt 코드 | 결과 | 단지 id | 사람 확인 |', '|---|---|---|---|---|---|---|');
  for (const g of gold)
    L.push(`| ${g.item.trade_name} | ${g.item.apt_seq} | ${g.item.kapt_name} | ${g.item.kapt_code} | ${g.reason} | ${g.cx_id ?? '-'} | ${g.item.human_checked === null ? '확인 전' : g.item.human_checked ? '맞음' : '틀림'} |`);
  return `${L.join('\n')}\n`;
}

export const AUTO_BEGIN = '<!-- report:complex-match 자동 생성 시작 -->';
export const AUTO_END = '<!-- report:complex-match 자동 생성 끝 -->';

/** 손으로 쓴 앞부분(시작 상태)은 그대로 두고 표시 사이만 바꾼다 */
export function spliceReport(doc: string, generated: string): string {
  const a = doc.indexOf(AUTO_BEGIN);
  const b = doc.indexOf(AUTO_END);
  if (a < 0 || b < a) return `${doc.trimEnd()}\n\n${AUTO_BEGIN}\n${generated}${AUTO_END}\n`;
  return `${doc.slice(0, a)}${AUTO_BEGIN}\n${generated}${doc.slice(b)}`;
}
