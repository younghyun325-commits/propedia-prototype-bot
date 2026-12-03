/**
 * A07-1 C 내 조건으로 보면. 리스트에 있으면 조건별 줄(리스트 카드 `CondRows` 그대로 — 판정 안 함 줄은 맨 아래 회색),
 * 빠졌으면 이유 줄(리스트 빠진 단지 보기와 같은 `excludeSentence`) + 규칙 링크·상태 배지. 완화 제안 문장은 쓰지 않는다(리스트에서만).
 * 맞는 평형대 칩을 누르면 가격·살 수 있나가 그 평형대 기준(`?area=`).
 */
import { useId } from 'react';
import type { MasterRow } from '../../../data/complexMaster';
import type { Regulation } from '../../../data/regulations';
import type { AreaRange } from '../../../domain/intakeStored';
import type { ListupConditionDef, ListupCondId, ListupMoney } from '../../../engine/listup/types';
import { CondRows, RuleBadge } from '../../listup/ComplexCard';
import { bandName, excludeSentence } from '../../listup/listView';
import { COMPLEX_COPY as C } from '../complexCopy';
import type { DetailJudge } from '../useComplexDetail';
import SectionShell from './SectionShell';

export default function ConditionsSection({
  judge,
  defs,
  condAsOf,
  row,
  money,
  area,
  today,
  landPermit,
  selectedArea,
  onArea,
}: {
  judge: DetailJudge;
  defs: ReadonlyMap<ListupCondId, ListupConditionDef>;
  condAsOf: Record<string, string>;
  row: MasterRow;
  money: ListupMoney | null;
  area: AreaRange | null;
  today: string;
  landPermit: Regulation | null;
  selectedArea: string | null;
  onArea: (a: string) => void;
}) {
  const idPrefix = useId();
  if (judge.kind === 'none') return null;
  const mustLabel = (factId: string) => [...defs.values()].find((d) => d.fact === factId)?.label ?? null;
  return (
    <SectionShell id="conds" title={C.sec.conds} source={C.sourceLine('리스트업 엔진(조건 판정) · 단지 사실 묶음', today)}>
      {judge.kind === 'item' ? (
        <>
          <CondRows item={judge.item} defs={defs} factsAsOf={condAsOf} idPrefix={idPrefix} />
          {judge.item.fitAreas.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={C.fitAreas} data-testid="conds-fit-areas">
              <span className="text-sm text-ink-sub">{C.fitAreas}</span>
              {judge.item.fitAreas.map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-pressed={selectedArea === a}
                  onClick={() => onArea(a)}
                  className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${selectedArea === a ? 'border-primary-border bg-primary-soft text-primary-ink' : 'border-border'}`}
                  data-testid="conds-area-chip"
                >
                  {bandName(a)}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-2" data-testid="conds-excluded">
          <p className="text-sm text-ink-sub">{C.excludedLead}</p>
          <ul className="space-y-1.5 text-sm">
            {judge.ex.reasons.map((r) => (
              <li key={r.code} className="flex flex-wrap items-center gap-1" data-testid={`conds-why-${r.code}`}>
                <span aria-hidden="true" className="font-semibold">
                  ✗
                </span>
                <span>{excludeSentence(r, { row, money, area, today, mustLabel })}</span>
                {r.code === 'REG' && r.rule_status && <RuleBadge verified={r.rule_status === 'verified'} />}
                {r.code === 'REG' && landPermit?.sources[0] && (
                  <a href={landPermit.sources[0].url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs underline" data-testid="conds-rule-link">
                    {C.ruleLink}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </SectionShell>
  );
}
