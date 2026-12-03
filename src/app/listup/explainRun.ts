/**
 * A06-2 카드 설명 문장 실행(지연 묶음 — `/list` 첫 화면 묶음에 넣지 않고 카드가 처음 그려진 뒤 useExplain이 한 번 받는다).
 * 설명 엔진(engine/explain — 문장 틀·고르기·숫자 가드·금액 읽기)은 이 파일을 통해서만 화면에 들어온다(check:dist가 이 묶음 크기를 따로 잼).
 */
import type { MasterRow } from '../../data/complexMaster';
import type { Fact } from '../../engine/facts/types';
import type { ListupItem, ListupMoney } from '../../engine/listup/types';
import type { IntakeFields } from '../../domain/intakeStored';
import type { ExplainSentence } from '../../engine/explain/guard';
import { explainCard, suppressForCautions } from '../../engine/explain/pick';
import { factLookup, masterFacts } from '../../engine/explain/facts';

export interface ExplainRunInput {
  item: ListupItem;
  row: MasterRow | undefined;
  facts: readonly Fact[] | null;
  fields: IntakeFields;
  money: ListupMoney | null;
  today: string;
  hub: { id: string; name: string } | null;
  /** A07-0 화면에 보이는 주의 줄 종류(listView cautionsOf kind) — 같은 뜻의 문장은 고르지 않음 */
  cautionKinds?: readonly string[];
}

/** 가드를 통과한 문장(실패면 빈 목록 — 개발 모드에서만 콘솔 한 줄) */
export function runExplain(x: ExplainRunInput, dev = false): ExplainSentence[] {
  const r = explainCard(x.item, factLookup(masterFacts(x.row, x.item, x.hub?.id ?? null), x.facts), { fields: x.fields, money: x.money }, {
    today: x.today,
    hub: x.hub,
    suppress: suppressForCautions(x.cautionKinds ?? []),
  });
  if (!r.guard.ok && dev) console.warn('[explain]', x.item.cx_id, r.guard.failures.map((f) => f.code).join(','));
  return r.sentences;
}
