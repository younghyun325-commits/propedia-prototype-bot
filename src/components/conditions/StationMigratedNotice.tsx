/**
 * P47 D121 옛 역 조건(초역세권·역세권)을 '역 가까움 500m'로 옮긴 사용자에게 한 번 보이는 안내.
 * [바꾸기] = 내 조건 패널을 그 줄로 연다. [바꾸기]·닫기 어느 쪽이든 store preferences.stationMigrated를 지워 다시 보이지 않는다.
 */
import { X } from 'lucide-react';
import { useAnalysisStore } from '../../store/analysis';
import { openConditionPanel } from '../../lib/conditionUiStore';
import { STATION_MIGRATED_ACTION, STATION_MIGRATED_NOTICE, STATION_PREF_ID } from '../../config/station';
import { prefKey } from '../../engine/conditions/fields';

const clear = () => useAnalysisStore.getState().setSection('preferences', { stationMigrated: undefined });

export default function StationMigratedNotice() {
  const on = useAnalysisStore((s) => s.preferences.stationMigrated === true);
  if (!on) return null;
  return (
    <div role="status" className="flex items-center gap-2 border-b border-border bg-primary-soft px-4 py-1.5 text-sm" data-testid="station-migrated-notice">
      <span className="min-w-0 flex-1 text-ink">{STATION_MIGRATED_NOTICE}</span>
      <button
        type="button"
        className="shrink-0 whitespace-nowrap rounded-control border border-primary-border bg-white px-2.5 py-0.5 font-semibold text-primary-ink"
        onClick={(e) => {
          clear();
          openConditionPanel(prefKey(STATION_PREF_ID), null, e.currentTarget);
        }}
        data-testid="station-migrated-change"
      >
        {STATION_MIGRATED_ACTION}
      </button>
      <button type="button" aria-label="안내 닫기" className="shrink-0 rounded-control p-1 text-ink-sub hover:bg-white" onClick={clear} data-testid="station-migrated-close">
        <X size={14} aria-hidden />
      </button>
    </div>
  );
}
