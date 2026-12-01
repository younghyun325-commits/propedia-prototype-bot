/**
 * A11a-1 D 공휴일 수동 목록 읽기·검사·비교(순수 + 파일 경로). build:holidays-manual·check:holidays·테스트 공용.
 * 검사: 날짜 형식·중복·연도 범위·출처 id가 sources에 있음·status draft|confirmed·confirmed면 confirmed_by·confirmed_on 필수.
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';

export interface ManualDay {
  date: string;
  name: string;
  kind: 'holiday' | 'substitute';
  source: string;
  /** A08 P1-2(H-71): 지정 여부가 불확실한 날은 uncertain — 엔진은 공휴일로 보고 통화를 막는다. 없으면 certain */
  confidence?: 'certain' | 'uncertain';
  note?: string;
}
export interface ManualHolidays {
  status: 'draft' | 'confirmed';
  confirmed_by: string | null;
  confirmed_on: string | null;
  sources: { id: string; title: string; url: string; read_on: string; note?: string }[];
  years: number[];
  days: ManualDay[];
  missing: string[];
}

export const MANUAL_YAML = (root: string) => path.join(root, 'data-src', 'holidays-manual.yaml');
export const MANUAL_JSON = (root: string) => path.join(root, 'src', 'data', 'calls', 'holidays-manual.json');

export const readManualYaml = (root: string): ManualHolidays => YAML.parse(fs.readFileSync(MANUAL_YAML(root), 'utf8')) as ManualHolidays;

export function manualProblems(m: ManualHolidays): string[] {
  const out: string[] = [];
  if (m.status !== 'draft' && m.status !== 'confirmed') out.push(`status는 draft 또는 confirmed: ${String(m.status)}`);
  if (m.status === 'confirmed' && (!m.confirmed_by || !/^\d{4}-\d{2}-\d{2}$/.test(String(m.confirmed_on ?? '')))) out.push('confirmed면 confirmed_by·confirmed_on(YYYY-MM-DD)이 필요해요');
  const ids = new Set((m.sources ?? []).map((s) => s.id));
  const seen = new Set<string>();
  for (const d of m.days ?? []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || Number.isNaN(Date.parse(`${d.date}T00:00:00Z`))) out.push(`날짜 형식: ${d.date}`);
    if (seen.has(d.date)) out.push(`같은 날짜 두 번: ${d.date}`);
    seen.add(d.date);
    if (!m.years.includes(Number(d.date.slice(0, 4)))) out.push(`years 밖 날짜: ${d.date}`);
    if (!d.name) out.push(`이름 없음: ${d.date}`);
    if (d.kind !== 'holiday' && d.kind !== 'substitute') out.push(`kind: ${d.date}`);
    if (!ids.has(d.source)) out.push(`출처 id 없음: ${d.date} ${d.source}`);
    if (d.confidence !== undefined && d.confidence !== 'certain' && d.confidence !== 'uncertain') out.push(`confidence: ${d.date}`);
  }
  return out;
}

/** 엔진이 읽는 JSON(같은 내용, 날짜순) */
export function manualJson(m: ManualHolidays): string {
  const body = {
    _note: 'npm run build:holidays-manual이 data-src/holidays-manual.yaml로 만든 파일(손으로 고치지 않음)',
    status: m.status,
    confirmed_by: m.confirmed_by,
    confirmed_on: m.confirmed_on,
    years: m.years,
    days: [...m.days]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(({ date, name, kind, confidence }) => ({ date, name, kind, confidence: confidence ?? 'certain' })),
    missing: m.missing ?? [],
  };
  return `${JSON.stringify(body, null, 1)}\n`;
}

/** API 목록과 수동 목록의 차이(같은 해만) */
export function diffHolidays(api: readonly { date: string }[], manual: readonly { date: string }[], years: readonly number[]): { onlyApi: string[]; onlyManual: string[] } {
  const inYears = (d: string) => years.includes(Number(d.slice(0, 4)));
  const a = new Set(api.map((d) => d.date).filter(inYears));
  const b = new Set(manual.map((d) => d.date).filter(inYears));
  return { onlyApi: [...a].filter((d) => !b.has(d)).sort(), onlyManual: [...b].filter((d) => !a.has(d)).sort() };
}
