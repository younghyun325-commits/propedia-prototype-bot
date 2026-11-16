/**
 * P20 C-6 저장값 일부를 읽지 못해 새로 시작했을 때 한 번 보이는 안내(src/store/recovery.ts). "확인"으로 닫는다.
 */
import { useRecoveryNotice } from '../store/recovery';

export default function RecoveryNotice() {
  const message = useRecoveryNotice((s) => s.message);
  if (!message) return null;
  return (
    <div role="status" className="flex items-center gap-3 border-b border-amber-200 bg-warn-bg px-8 py-2.5 text-sm text-warn-text" data-testid="recovery-notice">
      <span className="flex-1">{message}</span>
      <button
        type="button"
        className="rounded-control border border-amber-300 bg-white px-3 py-1 text-xs font-medium"
        onClick={() => useRecoveryNotice.setState({ message: null })}
      >
        확인
      </button>
    </div>
  );
}
