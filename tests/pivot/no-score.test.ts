/**
 * A01 F-4 점수·순위 없음(CLAUDE.md 0-2-1, 원칙 4). `src/engine/**`가 내보내는 이름·결과 타입 칸과 `src/app/**`에
 * score·rank(대소문자, Score·ranking 포함) 이름이 새로 생기면 실패한다.
 * 이미 있는 것은 아래 예외 목록(파일·이름·이유)으로만 허용한다 — 모두 단지 점수·순위가 아니다.
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..', '..');
const NAME_RE = /score|rank/i;

/** `파일:이름` → 이유 */
export const NO_SCORE_EXCEPTIONS: Readonly<Record<string, string>> = {
  'src/engine/fit.ts:FIT_RANK': '신호등 다섯 색의 고정 순서(평형대가 여럿일 때 가장 좋은 판정을 고름) — 단지 점수가 아니다',
  'src/engine/conditions/merge.ts:SOURCE_RANK': '조건 출처 덮어쓰기 우선순위(내가 고름 > 내가 말함 > …, P40 D55) — 단지와 무관',
  'src/engine/products.ts:creditRateForScore': '사용자 신용점수 구간에 맞는 대출 금리 찾기(금융사 공시) — 단지 점수가 아니다',
};

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

const isExported = (n: ts.Node) => !!(ts.getCombinedModifierFlags(n as ts.Declaration) & ts.ModifierFlags.Export);

/** 내보낸 이름 + 내보낸 interface·type의 칸 이름(중첩 타입 글자 포함). src/app은 모든 선언·칸·식별자 */
function namesIn(file: string, all: boolean): string[] {
  const src = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: string[] = [];
  const members = (node: ts.Node) => {
    const visit = (n: ts.Node) => {
      if ((ts.isPropertySignature(n) || ts.isPropertyDeclaration(n)) && n.name && ts.isIdentifier(n.name)) out.push(n.name.text);
      ts.forEachChild(n, visit);
    };
    visit(node);
  };
  if (all) {
    const visit = (n: ts.Node) => {
      if (ts.isIdentifier(n)) out.push(n.text);
      if (ts.isPropertyAssignment(n) && ts.isStringLiteral(n.name)) out.push(n.name.text);
      ts.forEachChild(n, visit);
    };
    visit(src);
    return out;
  }
  for (const st of src.statements) {
    if (ts.isExportDeclaration(st) && st.exportClause && ts.isNamedExports(st.exportClause)) for (const el of st.exportClause.elements) out.push(el.name.text);
    if (!isExported(st)) continue;
    if (ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) {
      out.push(st.name.text);
      members(st);
    } else if (ts.isFunctionDeclaration(st) && st.name) {
      out.push(st.name.text);
    } else if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) out.push(d.name.text);
    } else if (ts.isEnumDeclaration(st) || ts.isClassDeclaration(st)) {
      if (st.name) out.push(st.name.text);
      members(st);
    }
  }
  return out;
}

function hits(): string[] {
  const found: string[] = [];
  for (const [dir, all] of [
    [path.join(ROOT, 'src', 'engine'), false],
    [path.join(ROOT, 'src', 'app'), true],
  ] as const)
    for (const f of walk(dir)) {
      const rel = path.relative(ROOT, f).split(path.sep).join('/');
      for (const n of new Set(namesIn(f, all))) if (NAME_RE.test(n)) found.push(`${rel}:${n}`);
    }
  return found.sort();
}

describe('A01 점수·순위 칸 없음', () => {
  it('src/engine 내보내는 이름·결과 타입 칸, src/app 모든 이름에 score·rank가 없다(예외 목록만)', () => {
    const found = hits();
    expect(found.filter((h) => !(h in NO_SCORE_EXCEPTIONS))).toEqual([]);
  });
  it('예외 목록은 실제로 있는 것만(지운 것이 남지 않게), 이유가 비어 있지 않다', () => {
    const found = new Set(hits());
    for (const [k, why] of Object.entries(NO_SCORE_EXCEPTIONS)) {
      expect(found.has(k), k).toBe(true);
      expect(why.length).toBeGreaterThan(10);
    }
  });
  it('검사기가 새 칸을 잡는다(가짜 파일)', () => {
    const tmp = path.join(ROOT, 'node_modules', '.cache', 'a01-no-score-probe.ts');
    fs.mkdirSync(path.dirname(tmp), { recursive: true });
    fs.writeFileSync(tmp, 'export interface ListItem { id: string; listScore: number; detail: { ranking: number } }\nexport const x = 1;\n');
    try {
      expect(namesIn(tmp, false).filter((n) => NAME_RE.test(n)).sort()).toEqual(['listScore', 'ranking']);
    } finally {
      fs.rmSync(tmp, { force: true });
    }
  });
});
