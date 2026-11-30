/**
 * A03 C `npm run report:complex-match` → docs/data/COMPLEX_MATCH.md의 자동 생성 부분(맨 위 "시작 상태"는 손으로 쓴 부분이라 그대로).
 * `-- --check`면 쓰지 않고 같은지만(테스트 tests/complexes/match-report.test.ts가 같은 함수로 대조). 네트워크 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { ROOT } from '../lib/env';
import { readNameRules } from '../gangnam/common';
import type { ComplexMasterFile } from '../../src/data/complexMaster';
import { reportMarkdown, spliceReport, type GoldItem, type ReportInputs, type UnmatchedRow } from './report';

export const REPORT_FILE = (root: string) => path.join(root, 'docs', 'data', 'COMPLEX_MATCH.md');

export function readReportInputs(root: string): ReportInputs {
  const read = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')) as T;
  const master = read<ComplexMasterFile>('public/data/gangnam/complex-master.json');
  const kapt = read<{ complexes: { kapt_code: string; name: string; kapt_type: string | null }[] }>('data-src/derived/complexes-kapt.json').complexes;
  const cx = read<{ complexes: { complex_id: string; match_methods: string[] }[] }>('public/data/gangnam/complexes.json').complexes;
  const off = read<{ complexes: { officetel_id: string; trade_count_36m: number; rent_count_36m: number }[] }>('public/data/gangnam/officetels-complexes.json').complexes;
  const index = read<{ unmatched: UnmatchedRow[] }>('data-src/derived/complex-index.json');
  const gold = (YAML.parse(fs.readFileSync(path.join(root, 'evals', 'goldset', 'complexes.yaml'), 'utf8')) as { items: GoldItem[] }).items;
  return {
    master,
    kaptList: kapt.map((k) => ({ kapt_code: k.kapt_code, name: k.name, kapt_type: k.kapt_type })),
    matchMethods: Object.fromEntries(cx.map((c) => [c.complex_id, c.match_methods])),
    officetelCounts: Object.fromEntries(off.map((o) => [o.officetel_id, o.trade_count_36m + o.rent_count_36m])),
    unmatched: index.unmatched,
    gold,
    nameRules: readNameRules(),
  };
}

export function reportDoc(root: string): string {
  const f = REPORT_FILE(root);
  const cur = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '# 단지 매칭 보고서(COMPLEX_MATCH)\n';
  return spliceReport(cur, reportMarkdown(readReportInputs(root)));
}

function main(): void {
  const f = REPORT_FILE(ROOT);
  const next = reportDoc(ROOT);
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== next) {
      console.error('report:complex-match --check: COMPLEX_MATCH.md가 지금 자료와 달라요. npm run report:complex-match를 돌려 주세요.');
      process.exit(1);
    }
    console.log('report:complex-match --check 통과');
    return;
  }
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, next);
  console.log(`report:complex-match: ${path.relative(ROOT, f)}`);
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) main();
