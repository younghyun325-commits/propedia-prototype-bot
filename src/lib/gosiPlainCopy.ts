/**
 * P45 D-2 고시 "쉽게 말하면" 상자·근거 창 원문 쪽 이미지 문구(한 곳). 판단 문구 없이 사실과 안내만.
 * 줄 순서: ① 문서 종류 한 줄(config/gosiExplain) ② 건별 1~2줄(gosi-plain.json) ③ 이 단지·필지와의 관계(있을 때, 지금 link_basis 문구 그대로)
 * ④ 원문 안내 + [원문 보기]. 모두 합쳐 4줄을 넘지 않게 ③은 자리가 있을 때만.
 */
import { TERM_DRAFT_NOTE } from './termCopy';
import { regulationText, type RegulationText } from './regulationText';
import type { Regulation } from '../data/regulations';
import { gosiKindLine } from '../config/gosiExplain';
import type { GosiPlainEntry } from '../data/gosiPlain';

export const GOSI_PLAIN_HEAD = '쉽게 말하면';
/** 검토 전 표시는 용어 설명 창과 같은 말(termCopy) */
export const GOSI_PLAIN_DRAFT = TERM_DRAFT_NOTE;
export const GOSI_PLAIN_MORE = '자세한 내용은 원문에서 확인할 수 있어요.';
export const GOSI_PLAIN_OPEN = '원문 보기';
/** 고정 고지(Disclaimer)가 이 자리에서 보이지 않을 때 상자 아래 한 줄 */
export const GOSI_PLAIN_CAUTION = '참고용 설명이며 투자나 법률 판단의 근거가 아니에요.';
export const GOSI_PLAIN_ERROR = '쉬운 설명을 불러오지 못했어요.';
/** D106 이미지를 넣지 않는 문서(계획서·보도자료)의 근거 창 한 줄 */
export const PAGE_EXCLUDED_NOTE = '계획서·보도자료는 원문 주소에서 볼 수 있어요.';
export const PAGE_EXCLUDED_LINK = '원문 주소 열기';
/** 근거 창 이미지 alt */
export const pageImageAlt = (shortTitle: string, page: number): string => `${shortTitle} ${page}쪽 원문`;

/** 줄 상한(D-2) */
export const GOSI_PLAIN_MAX_LINES = 4;

export type PlainLine = { kind: 'kind' | 'plain' | 'regulation' | 'relation' | 'more'; text: string };

/** 규제 연결 문서(D6·D7·D8, D109)의 한 줄: regulationText(inspector) 이름 — 범위(+ 기간이 지났으면 그 안내) */
export function regulationLine(t: RegulationText): string {
  return [`${t.title} — ${t.scope}`, t.statusText].filter(Boolean).join(' · ');
}

/** 상자 줄 만들기(순수). reg가 있으면 ①·② 대신 규제 한 줄 */
export function plainLines(args: {
  docKind: string | null;
  entry: GosiPlainEntry | null;
  reg?: { reg: Regulation; today: string } | null;
  relation?: string | null;
}): { lines: PlainLine[]; draft: boolean } {
  const out: PlainLine[] = [];
  let draft = false;
  if (args.reg) {
    out.push({ kind: 'regulation', text: regulationLine(regulationText(args.reg.reg, 'inspector', args.reg.today)) });
  } else {
    const k = gosiKindLine(args.docKind);
    if (k) {
      out.push({ kind: 'kind', text: k.line });
      if (k.review === 'draft') draft = true;
    }
    for (const l of args.entry?.lines ?? []) out.push({ kind: 'plain', text: l.text });
    if (args.entry?.review_status === 'draft') draft = true;
  }
  // ① + ②(최대 2줄) = 최대 3줄, ④까지 4줄. ③ 관계 줄은 ④를 더해도 4줄 안일 때만
  if (args.relation && out.length + 2 <= GOSI_PLAIN_MAX_LINES) out.push({ kind: 'relation', text: args.relation });
  out.push({ kind: 'more', text: GOSI_PLAIN_MORE });
  return { lines: out, draft };
}
