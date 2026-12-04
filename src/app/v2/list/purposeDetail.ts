/**
 * DS10 S9(D537) 상세 "나에게 중요한 것" — v5.2 P54 순서·문장·요약 틀(domain/purposeView orderedRules·summaryTemplateOf)을 그대로 쓰고,
 * 이 단지에 해당하는 규칙만 새 화면 자료(단지 마스터 줄·리스트업 색)로 정한다(옛 신호등 엔진을 받지 않음):
 *  - 토지거래허가·조정대상지역·투기과열지구 = 마스터 regulation_ids(리스트업 규제 판정과 같은 칸)
 *  - 정비사업 구역 안 = 마스터 redev_badge(DS5-4) · 조합원 지위 양도 제한 = 투기과열 + 정비
 *  - 동 단위 고시 = gosi.json by_bjd(domain/dongNotices) · 대출 한도·취득세 주택 수 = 늘
 * 조건 규칙(가격·평형·선호)은 바로 위 "내 조건과 비교"가 보여 주므로 넣지 않는다(D172 합침 — 같은 내용을 두 번 쓰지 않음).
 * 목적은 순서·문장만 바꾸고 판정은 바꾸지 않는다(D171).
 */
import type { MasterRow } from '../../../data/complexMaster';
import type { PersonaRulesFile } from '../../../data/personaRules';
import type { DongNotice } from '../../../domain/dongNotices';
import type { Purpose } from '../../../domain/purpose';
import type { AnswerFacts } from '../../../domain/purposeAnswers';
import { orderedRules, summaryTemplateOf, type ApplicableRule, type PurposeRuleItem, type PurposeSummary } from '../../../domain/purposeView';
import type { ListupColor } from '../../../engine/listup/color';
import type { FitResult } from '../../../engine/fit';
import type { UseKind } from '../../../engine/opportunity';

export interface DetailPurposeView {
  summary: PurposeSummary | null;
  items: PurposeRuleItem[];
}

/** 순수: 이 단지에 해당하는 규칙(조건 규칙 빼고) */
export function applicableForRow(row: MasterRow | undefined, dongNotices: readonly DongNotice[]): Map<string, ApplicableRule> {
  const out = new Map<string, ApplicableRule>();
  const s = (row?.summary ?? {}) as unknown as { regulation_ids?: readonly string[]; redev_badge?: { kind: string; stage: string | null } | null };
  const regs = s.regulation_ids ?? [];
  if (regs.includes('land-permit-seoul-apt')) out.set('reg_land_permit', { line: null, note: null });
  if (regs.includes('adjusted-area')) out.set('reg_adjusted_area', { line: null, note: null });
  const spec = regs.includes('overheated-district');
  if (spec) out.set('reg_speculation_area', { line: null, note: null });
  if (s.redev_badge) out.set('reg_redevelopment', { line: null, note: null });
  if (spec && s.redev_badge) out.set('reg_member_transfer', { line: null, note: null });
  if (dongNotices.length) out.set('reg_dong_notice', { line: null, note: null, links: dongNotices });
  out.set('loan_limit', { line: null, note: null });
  out.set('tax_acquisition_count', { line: null, note: null });
  return out;
}

/** 순수: 상세 "나에게 중요한 것"(목적 순서·문장·요약). 요약 틀은 리스트업 색을 신호등 색처럼 넣고, 가격 빨강은 엔진이 가격으로 뺀 단지만 */
export function purposeDetailView(args: {
  purpose: Purpose;
  row: MasterRow | undefined;
  color: ListupColor;
  priceFail: boolean;
  file: PersonaRulesFile | null;
  dongNotices: readonly DongNotice[];
  use: UseKind;
  answers?: AnswerFacts;
}): DetailPurposeView {
  const items = orderedRules(args.purpose, applicableForRow(args.row, args.dongNotices), args.file, (id) => id, args.answers);
  const result = { status: args.color, band: null, items: args.priceFail ? [{ key: 'price', verdict: 'fail' }] : [] } as unknown as FitResult;
  return { summary: summaryTemplateOf(args.purpose, result, items, args.use), items };
}
