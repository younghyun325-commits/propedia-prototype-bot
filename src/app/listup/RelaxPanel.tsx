/** A05-1 완화 제안 자리(묶음 1이 0~2곳일 때) — A05-2에서 제안·적용·되돌리기를 채운다 */
import type { IntakeFields } from '../../domain/intakeStored';
import type { ListupResult } from '../../engine/listup/types';
import { LIST_COPY as C } from './listCopy';

export default function RelaxPanel({ knownFit }: { result: ListupResult; fields: IntakeFields; knownFit: number }) {
  if (knownFit > 0) return null;
  return (
    <div className="rounded-card border border-border bg-surface p-3 text-sm" data-testid="relax-panel">
      {C.none}
    </div>
  );
}
