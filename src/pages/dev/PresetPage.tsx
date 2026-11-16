/**
 * /dev/preset — P19 B 검토용 시작 상태(개발 전용, 사이드바에 넣지 않음, 운영 빌드에 없음).
 * 시나리오 버튼을 누르면 store 전체(입력·즐겨찾기·담은 사무소·통화 준비·통화 기록)를 채우고 지정한 화면으로 보낸다.
 * 값은 src/dev/presets.ts 한 곳(입력 예시 값, 규칙 숫자 없음).
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEV_PRESET_MARKER, PRESETS, applyPresetState, clearAllState } from '../../dev/presets';
import { StoreStateSchema } from '../../store/schema';
import { getScreen } from '../../screens';

export default function PresetPage() {
  const nav = useNavigate();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-8" data-marker={DEV_PRESET_MARKER}>
      <h1 className="text-xl font-semibold">검토용 시작 상태(개발 전용)</h1>
      <p className="text-sm text-ink-muted">
        버튼을 누르면 이 브라우저의 분석 입력·즐겨찾기·담은 사무소·통화 준비·통화 기록이 시나리오 값으로 바뀌어요. 값은 입력 예시이며 실제 사람의 값이 아니에요.
      </p>
      <ul className="space-y-3">
        {PRESETS.map((p) => {
          const target = getScreen(p.start);
          return (
            <li key={p.id} className="rounded-card border border-border bg-white p-4" data-testid={`preset-${p.id}`}>
              <p className="font-semibold">{p.name}</p>
              <p className="text-sm text-ink-sub">{p.purpose}</p>
              <p className="text-xs text-ink-muted">
                시작 화면: {p.start} {target.navLabel}
              </p>
              <button
                type="button"
                className="mt-2 rounded-control bg-primary px-3 py-1.5 text-sm font-semibold text-white"
                data-testid={`preset-apply-${p.id}`}
                onClick={() => {
                  const state = p.build();
                  const r = StoreStateSchema.safeParse(state);
                  if (!r.success) {
                    setMsg(`형식 오류: ${r.error.issues.map((i) => i.path.join('.')).join(', ')}`);
                    return;
                  }
                  applyPresetState(state);
                  void nav(target.path);
                }}
              >
                이 시나리오로 채우고 {p.start}로 가기
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        className="rounded-control border border-border px-3 py-1.5 text-sm"
        data-testid="preset-clear"
        onClick={() => {
          clearAllState();
          setMsg('처음 상태로 지웠어요');
        }}
      >
        처음 상태로 지우기
      </button>
      {msg && (
        <p className="text-sm" role="status">
          {msg}
        </p>
      )}
    </main>
  );
}
