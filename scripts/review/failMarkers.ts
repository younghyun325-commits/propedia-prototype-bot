/**
 * P45 A(D105) `review:screens` 실패 세기 한 곳.
 * 실패 = 단계 예외(시간 제한·오류로 끝나지 못한 화면) + 검사 실패(보고서 안 결과가 실패인 행).
 * - 각 검사 절은 결과마다 통과·실패 수를 `CheckTally`에 넘긴다(구조로 셈, 먼저).
 * - 보고서 글 검사(`scanReport`)는 안전망: 결과 칸 이름(`FAIL_COLUMNS`)과 늘 실패인 글(`FAIL_TEXT`)로 행을 센다.
 *   절이 넘긴 실패 수보다 글에서 더 많이 찾으면 그 차이를 실패로 더한다(어떤 절이 세기를 빠뜨려도 0이 되지 않게).
 * - 끝 요약 한 줄: `단계 n · 단계 예외 a · 검사 실패 b · 시간 s초`, 종료 코드는 a + b > 0이면 1.
 * tests/p45-review-fail-count.test.ts가 검사한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { REPORT_OWNERS, reportAllowed, type ReviewMode } from './runner';

/**
 * 결과 칸 이름 → 통과로 보는 값. 칸 이름이 정확히 같을 때만 본다
 * (예: DONG_P39 '동 배지 겹침'은 실패가 아닌 보고라 '겹침'과 다른 칸으로 둔다, LAYOUT_P28 '탭 줄 가로 넘침'도 보고).
 */
export const FAIL_COLUMNS: Readonly<Record<string, readonly string[]>> = {
  문제: ['-', '–', '—', '없음', ''],
  결과: ['화면 안', '-', '–', '없음', '통과', ''],
  '가로 넘침': ['없음', '아니오', '-', '–', ''],
  넘침: ['없음', '아니오', '-', '–', ''],
  겹침: ['없음', '-', '–', ''],
  '두 줄 탭': ['-', '–', '없음', ''],
};

/** 표 칸 어디에 있어도 실패인 글(지금 보고서들이 실패 행에 쓰는 문구) */
export const FAIL_TEXT: readonly string[] = [
  '설명 창을 열지 못함',
  '시간 제한',
  '인스펙터 규제 화면이 열리지',
  '버튼 없음',
  '조건 칩 바 없음',
  '두 줄?',
  '끝까지 스크롤해도 마지막 탭이 가려짐',
  '넘침 없는데 흐린 가장자리',
  '한도 넘음',
];

/** 설명 칸(무엇을 찍었는지 적는 글) — 이 칸 글에 '버튼 없음' 같은 말이 들어가도 실패가 아니다 */
export const DESCRIPTION_COLUMNS: readonly string[] = ['무엇', '내용', '캡처', '상태', '파일', '화면'];

/** 요약 줄 "검사 n건 · 문제 m건"·"넘침 또는 넘는 요소가 있는 화면 m건"·"두 줄 탭 m건" */
const SUMMARY_RE = /(?:· 문제|넘는 요소가 있는 화면|넘침 또는 넘는 요소|두 줄 탭) (\d+)건/g;

export type ReportScan = { failed: number; lines: { line: number; text: string }[] };

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim());

/** 보고서 글에서 실패 행을 센다(표 결과 칸 + 늘 실패인 글 + 요약 줄 중 큰 값) */
export function scanReport(md: string): ReportScan {
  const out: { line: number; text: string }[] = [];
  const rows = md.split(/\r?\n/);
  let head: string[] | null = null;
  let summaryMax = 0;
  rows.forEach((raw, i) => {
    const line = raw.trim();
    for (const m of line.matchAll(SUMMARY_RE)) summaryMax = Math.max(summaryMax, Number(m[1]));
    if (!line.startsWith('|')) {
      head = null;
      return;
    }
    const cs = cells(line);
    if (cs.every((c) => /^:?-{2,}:?$/.test(c))) return; // 구분 줄
    if (!head) {
      head = cs;
      return;
    }
    // 칸 글 안에 '|'가 있으면(예: "[2D | 3D] 버튼") 칸 수가 머리보다 많다 — 결과 칸은 오른쪽에 있으니 오른쪽부터 맞춘다
    const shift = cs.length - head.length;
    const bad = cs.some((c, j) => {
      const name = shift > 0 ? (j < shift ? undefined : head![j - shift]) : head![j];
      const pass = name !== undefined ? FAIL_COLUMNS[name] : undefined;
      if (pass && !pass.includes(c)) return true;
      if (name === undefined || DESCRIPTION_COLUMNS.includes(name)) return false;
      return FAIL_TEXT.some((t) => c.includes(t));
    });
    if (bad) out.push({ line: i + 1, text: line });
  });
  return { failed: Math.max(out.length, summaryMax), lines: out };
}

export type TallyRow = { report: string; checks: number; failed: number; reasons: string[] };

/** 검사 절이 넘기는 통과·실패 수를 보고서별로 모은다 */
export class CheckTally {
  private rows = new Map<string, TallyRow>();
  /** n건 검사, 그중 bad건 실패(사유는 출력용) */
  add(report: string, checks: number, bad: number, reasons: readonly string[] = []): void {
    const r = this.rows.get(report) ?? { report, checks: 0, failed: 0, reasons: [] };
    r.checks += checks;
    r.failed += bad;
    r.reasons.push(...reasons);
    this.rows.set(report, r);
  }
  /**
   * 보고서 글 검사로 맞춰 본다: 글에서 찾은 실패가 절이 넘긴 수보다 많으면 그 차이만큼 더한다.
   * 읽을 수 없는 파일은 건너뛴다(부분 실행에서 쓰지 않은 보고서).
   */
  reconcile(file: string, md: string): ReportScan {
    const scan = scanReport(md);
    const name = path.basename(file);
    const r = this.rows.get(name) ?? { report: name, checks: 0, failed: 0, reasons: [] };
    if (scan.failed > r.failed) {
      r.reasons.push(...scan.lines.map((l) => `${name}:${l.line} ${l.text.slice(0, 160)}`));
      r.failed = scan.failed;
    }
    this.rows.set(name, r);
    return scan;
  }
  get failed(): number {
    let n = 0;
    for (const r of this.rows.values()) n += r.failed;
    return n;
  }
  list(): TallyRow[] {
    return [...this.rows.values()];
  }
}

/**
 * 이번 실행이 쓴 보고서: 이 모드가 쓸 수 있고(REVIEW_ONLY면 자기 보고서만, runner `reportAllowed`) 실행 시작 뒤 바뀐 .md 파일.
 * 부분 실행에서 이번에 쓰지 않은 남의 옛 보고서는 세지 않는다.
 */
export function writtenReports(dir: string, mode: ReviewMode, since: number, mtime: (f: string) => number | null = statMtime): string[] {
  return Object.keys(REPORT_OWNERS)
    .filter((f) => f.endsWith('.md'))
    .map((f) => path.join(dir, f))
    .filter((f) => reportAllowed(f, mode))
    .filter((f) => {
      const t = mtime(f);
      return t !== null && t >= since;
    });
}
function statMtime(f: string): number | null {
  try {
    return fs.statSync(f).mtimeMs;
  } catch {
    return null;
  }
}

/** 이번 실행이 쓴 보고서를 다시 읽어 맞춰 본다 */
export function reconcileFiles(tally: CheckTally, files: readonly string[]): void {
  for (const f of files) {
    let md: string;
    try {
      md = fs.readFileSync(f, 'utf8');
    } catch {
      continue;
    }
    tally.reconcile(f, md);
  }
}

/** 끝 요약 한 줄과 종료 코드 */
export function finalSummary(steps: number, stepFailures: number, checkFailures: number, ms: number): { line: string; exitCode: 0 | 1 } {
  return {
    line: `단계 ${steps} · 단계 예외 ${stepFailures} · 검사 실패 ${checkFailures} · 시간 ${(ms / 1000).toFixed(1)}초`,
    exitCode: stepFailures + checkFailures > 0 ? 1 : 0,
  };
}

/** 실패가 있을 때 보고서 파일과 줄 */
export function failureLines(tally: CheckTally): string[] {
  return tally
    .list()
    .filter((r) => r.failed > 0)
    .flatMap((r) => [`- ${r.report}: 실패 ${r.failed}건`, ...r.reasons.slice(0, 20).map((x) => `    ${x}`)]);
}
