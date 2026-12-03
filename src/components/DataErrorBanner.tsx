/**
 * P20 C-5 자료 파일을 못 읽었을 때 화면 위 안내: "자료를 불러오지 못했어요: {자료 이름}(파일)" + "다시 시도".
 * 다시 시도는 캐시를 비우고 본문만 다시 그린다(onRetry). 원인 문구는 작게(개발 확인용).
 */
import { DATA_ERROR_TITLE, DATA_RETRY_LABEL, clearAllDataErrors, useDataErrors } from '../store/dataErrors';

export default function DataErrorBanner({ onRetry }: { onRetry: () => void }) {
  const errors = Object.values(useDataErrors((s) => s.errors));
  if (!errors.length) return null;
  return (
    <div role="alert" className="border-b border-amber-200 bg-warn-bg px-8 py-2.5 text-sm text-warn-text" data-testid="data-error-banner">
      <p className="font-medium">
        {DATA_ERROR_TITLE}: {errors.map((e) => `${e.label}(${e.file})`).join(', ')}
      </p>
      <p className="text-xs opacity-80">이 자료를 쓰는 숫자는 빠져 있어요. {errors.map((e) => e.message).join(' · ')}</p>
      <button
        type="button"
        className="mt-1 rounded-control border border-amber-300 bg-white px-3 py-1 text-xs font-medium"
        data-testid="data-error-retry"
        onClick={() => {
          // 자료 로더·스키마를 첫 화면 묶음에 넣지 않으려고 누를 때만 받는다(P18 A)
          void import('../data/resetData').then((m) => {
            m.resetAllDataCaches();
            clearAllDataErrors();
            onRetry();
          });
        }}
      >
        {DATA_RETRY_LABEL}
      </button>
    </div>
  );
}
