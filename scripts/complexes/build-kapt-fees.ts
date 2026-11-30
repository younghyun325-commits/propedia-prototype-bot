/**
 * A03b F `npm run build:kapt-fees` — 관리비 원본(data-src/raw/kapt-fees/, fetch:kapt-fees) + K-apt 기본 정보 원본(관리비 부과 면적 kaptMarea) →
 * data-src/derived/kapt-fees.json(커밋, 사실 묶음 build:complex-facts가 읽음). 네트워크 없음, 실행 시각 없음.
 * 응답 칸 이름(kaptFeeOps amountField)이 정해지기 전에는 원본이 있어도 읽지 않고 status 'not_parsed'(짐작해 읽지 않음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/env';
import { P } from '../gangnam/common';
import type { FeeMonth, FeeUnitMode } from '../../src/engine/facts/fees';
import { FEE_OPS, type FeeService } from './kaptFeeOps';
import { FEE_RAW } from './fetch-kapt-fees';

/** E-3 단위 판단 결과(정상 응답을 보기 전이라 'unknown' — KAPT_FEE_API.md) */
export const KAPT_FEE_UNIT_MODE: FeeUnitMode = 'unknown';
export const KAPT_FEES_OUT = (root: string) => path.join(root, 'data-src', 'derived', 'kapt-fees.json');

export interface KaptFeesFile {
  note: string;
  /** not_fetched 원본 없음 · not_parsed 원본은 있으나 응답 칸 이름 확인 전 · ok */
  status: 'not_fetched' | 'not_parsed' | 'ok';
  unit_mode: FeeUnitMode;
  source: string;
  /** 받은 발생년월 범위(YYYYMM) */
  months: { from: string | null; to: string | null };
  /** K-apt 코드 → 월별 값 */
  complexes: Record<string, FeeMonth[]>;
  /** K-apt 코드 → 관리비 부과 면적(㎡, 기본 정보 kaptMarea — 0·빈 값은 null) */
  area_m2: Record<string, number | null>;
}

/** 기본 정보 원본 하나 → kaptMarea(㎡) */
export function feeAreaOf(json: unknown): number | null {
  const it = (json as { response?: { body?: { item?: { kaptMarea?: unknown } } } })?.response?.body?.item;
  const v = typeof it?.kaptMarea === 'string' ? Number(it.kaptMarea) : it?.kaptMarea;
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
}

/** 관리비 응답 하나 → 금액(칸 이름이 주어졌을 때만, 음수·숫자 아님은 null) */
export function feeAmountOf(body: string, field: string): number | null {
  const j = JSON.parse(body) as { response?: { body?: { item?: unknown; items?: { item?: unknown } } } };
  const b = j.response?.body;
  const raw = b?.item ?? b?.items?.item ?? null;
  const it = (Array.isArray(raw) ? raw[0] : raw) as Record<string, unknown> | null;
  if (!it) return null;
  const v = typeof it[field] === 'string' ? Number(String(it[field]).replace(/,/g, '')) : it[field];
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
}

const LTRF_KEY: Record<string, keyof NonNullable<FeeMonth['ltrf']> | null> = { accrual: 'accrual', balance: 'balance', rate: 'rate', monthly_use: null };

export function buildKaptFees(root: string): { file: KaptFeesFile; problems: string[] } {
  const area: Record<string, number | null> = {};
  const basisDir = path.join(P.rawKapt, 'basis');
  for (const f of fs.existsSync(basisDir) ? fs.readdirSync(basisDir).filter((x) => /^A\w+\.json$/.test(x)).sort() : []) {
    area[f.replace(/\.json$/, '')] = feeAreaOf(JSON.parse(fs.readFileSync(path.join(basisDir, f), 'utf8')));
  }
  const raw = FEE_RAW(root);
  const complexes: Record<string, FeeMonth[]> = {};
  const problems: string[] = [];
  let anyRaw = false;
  let unparsed = 0;
  const yms = new Set<string>();
  for (const svc of ['common', 'individual', 'ltrf'] as FeeService[]) {
    const sdir = path.join(raw, svc);
    if (!fs.existsSync(sdir)) continue;
    for (const code of fs.readdirSync(sdir).filter((x) => /^A\w+$/.test(x)).sort()) {
      for (const ym of fs.readdirSync(path.join(sdir, code)).filter((x) => /^\d{6}$/.test(x)).sort()) {
        for (const f of fs.readdirSync(path.join(sdir, code, ym)).filter((x) => x.endsWith('.json'))) {
          anyRaw = true;
          const op = FEE_OPS.find((o) => o.service === svc && o.code === f.replace(/\.json$/, ''));
          if (!op?.amountField) {
            unparsed++;
            continue;
          }
          const v = feeAmountOf(fs.readFileSync(path.join(sdir, code, ym, f), 'utf8'), op.amountField);
          const months = (complexes[code] ??= []);
          let m = months.find((x) => x.ym === ym);
          if (!m) months.push((m = { ym }));
          yms.add(ym);
          if (svc === 'ltrf') {
            const k = LTRF_KEY[op.code];
            if (k) (m.ltrf ??= {})[k] = v;
          } else (m[svc] ??= {})[op.code] = v;
        }
      }
    }
  }
  if (unparsed) problems.push(`응답 칸 이름(amountField) 확인 전이라 읽지 않은 원본 ${unparsed}개 — scripts/complexes/kaptFeeOps.ts`);
  for (const k of Object.keys(complexes)) complexes[k]!.sort((a, b) => b.ym.localeCompare(a.ym));
  const sorted = [...yms].sort();
  return {
    file: {
      note: 'npm run build:kapt-fees가 만든 파일(손으로 고치지 않음). 원본 data-src/raw/kapt-fees/(git 제외)·data-src/raw/kapt/basis/',
      status: !anyRaw ? 'not_fetched' : Object.keys(complexes).length ? 'ok' : 'not_parsed',
      unit_mode: KAPT_FEE_UNIT_MODE,
      source: 'K-apt 공동주택관리비(국토교통부 공용관리비·개별사용료·장기수선충당금, 공공데이터포털)',
      months: { from: sorted[0] ?? null, to: sorted.at(-1) ?? null },
      complexes,
      area_m2: area,
    },
    problems,
  };
}

function main(): void {
  const { file, problems } = buildKaptFees(ROOT);
  fs.writeFileSync(KAPT_FEES_OUT(ROOT), `${JSON.stringify(file, null, 1)}\n`);
  const areas = Object.values(file.area_m2);
  console.log(
    `build:kapt-fees: ${file.status} · 값 있는 단지 ${Object.keys(file.complexes).length} · 월 ${file.months.from ?? '-'}~${file.months.to ?? '-'} · 관리비 부과 면적 있음 ${areas.filter((x) => x !== null).length}/${areas.length}`,
  );
  for (const p of problems) console.log(`  ${p}`);
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) main();
