/**
 * DS5-5 A(D504) → DS10 S10(D539) 내 AI(MCP를 연결한 AI 앱)에 붙여 넣을 짧은 글.
 * - 상세 "이 단지를 내 AI에게 물어보기": 질문 한 줄 + 단지 이름·id + 목적 + 조건 이름(돈 제외) + 부를 도구(get_complex).
 * - 담기 시트 "담은 단지 AI에게 비교 물어보기": 질문 한 줄 + 담은 단지 이름·id + 목적 + 조건 이름(돈 제외) + 부를 도구(compare_complexes).
 * **돈 값(예산·소득·대출)은 넣지 않는다** — 조건 이름에서 가격(예산) 조건을 빼고, 값도 이름만(원칙 1 — 시험으로 고정). 판단은 사용자의 AI가 한다(D139).
 * 이 글은 화면 문구가 아니라 AI에게 보내는 요청이라 copy 파일 밖에 둔다(화면에 보이는 문구는 plainDetail.ai).
 * 정식 id는 상세가 이미 아는 값을 받는다(주소 id 바꾸기 모듈을 가져오면 공용 조각이 생겨 첫 화면 미리 받기 목록이 늘어서 — D507).
 */
import type { ListupCondId } from '../../../engine/listup/types';
import { PURPOSE_LABEL, type Purpose } from '../../../domain/purpose';
import { plainList as L } from '../../../copy/plainList';

/** 돈과 이어진 조건(예산 여유) — 이름도 넣지 않는다 */
const MONEY_CONDS: readonly ListupCondId[] = ['price_margin'];

/** 리스트업 조건 결과 → 조건 이름(돈 조건 뺌, 판정하지 않은 조건 뺌, 같은 이름 한 번) */
export function askCondNames(conds: readonly { id: ListupCondId; state: string }[]): string[] {
  const out: string[] = [];
  for (const c of conds) {
    if (c.state === 'no_threshold' || MONEY_CONDS.includes(c.id)) continue;
    const n = L.cond[c.id]?.name;
    if (n && !out.includes(n)) out.push(n);
  }
  return out;
}

export interface AskAiInput {
  name: string;
  /** 정식 단지 id(cx_id, 예: kapt:A13583507) */
  cxId: string;
  /** MCP 연결 주소(lib/mcpUrl — 사이트 주소 + /api/mcp) */
  mcp: string;
  purpose?: Purpose;
  /** 조건 이름(askCondNames — 돈 조건 없음) */
  conds?: readonly string[];
}

const purposeLine = (p: Purpose | undefined) => (p && p !== 'unset' ? `내 목적: ${PURPOSE_LABEL[p]}(${p})` : null);
const condLine = (c: readonly string[] | undefined) => (c && c.length ? `내 조건(돈 제외): ${c.join(' · ')}` : null);

export function askAiLinkText({ name, cxId, mcp, purpose, conds }: AskAiInput): string {
  return [
    `강남구 단지 "${name}" — 내 목적과 조건에 비춰 어떤지 알려 줘.`,
    `단지 id: ${cxId}`,
    purposeLine(purpose),
    condLine(conds),
    `프로페디아 연결(MCP ${mcp})이 있으면 get_complex 도구에 id "${cxId}"${purpose && purpose !== 'unset' ? `와 purpose "${purpose}"` : ''}를 넣어 사실을 받아서 설명해 줘.`,
    '판단은 네가 하고, 모르는 값은 모른다고 말해 줘.',
  ]
    .filter((x): x is string => !!x)
    .join('\n');
}

export interface AskCompareInput {
  items: readonly { name: string; cxId: string }[];
  mcp: string;
  purpose?: Purpose;
  conds?: readonly string[];
}

export function askCompareText({ items, mcp, purpose, conds }: AskCompareInput): string {
  const ids = items.map((x) => x.cxId);
  return [
    `강남구 단지 ${items.length}곳을 내 목적과 조건에 비춰 비교해 줘.`,
    ...items.map((x) => `- ${x.name}(단지 id ${x.cxId})`),
    purposeLine(purpose),
    condLine(conds),
    `프로페디아 연결(MCP ${mcp})이 있으면 compare_complexes 도구에 ids ${JSON.stringify(ids)}를 넣어 사실을 받아서 비교해 줘.`,
    '판단은 네가 하고, 모르는 값은 모른다고 말해 줘.',
  ]
    .filter((x): x is string => !!x)
    .join('\n');
}
