/**
 * P32 E 목록 화면 상태 칸(S12): 아이콘 + 화면 말(색만으로 뜻을 전하지 않는다). 평형대 하나 기준(statusForBand).
 * FitDongCounts: S12 동 행 색별 개수(그 평형대).
 */
import { useFitStore } from '../../lib/fitStore';
import { FIT_COLOR_NAME } from '../../engine/fit';
import { FIT_STATUSES, fitStyle, statusForBand, type FitStatus } from '../../lib/fitView';
import { FitDot } from './FitBadge';

export function FitCell({
  complexId,
  band,
  testId = 'complex-fit',
}: {
  complexId: string;
  band: string;
  testId?: string;
}) {
  const r = useFitStore((s) => s.fit?.value.byId[complexId]);
  const st = statusForBand(r, band);
  if (!st) return null;
  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-ink"
      data-testid={testId}
      data-status={st}
    >
      <FitDot status={st} size={18} />
      {fitStyle(st).label}
    </span>
  );
}

export function FitDongCounts({ bjd, band }: { bjd: string; band: string }) {
  const all = useFitStore((s) => s.fit?.value);
  if (!all) return null;
  const n: Record<FitStatus, number> = { green: 0, yellow: 0, red: 0, gray: 0 };
  let any = false;
  for (const [id, m] of Object.entries(all.meta)) {
    if (m.bjd !== bjd) continue;
    const st = statusForBand(all.byId[id], band);
    if (!st) continue;
    n[st]++;
    any = true;
  }
  if (!any) return null;
  return (
    <span
      className="mt-0.5 flex flex-wrap gap-x-2 text-xs font-normal text-ink-sub"
      data-testid="dong-fit-counts"
      data-counts={JSON.stringify(n)}
    >
      {FIT_STATUSES.filter((s) => n[s] > 0).map((s) => (
        <span key={s} className="inline-flex items-center gap-0.5 whitespace-nowrap">
          <span aria-hidden="true">{fitStyle(s).icon}</span>
          {FIT_COLOR_NAME[s]} {n[s]}곳
        </span>
      ))}
    </span>
  );
}
