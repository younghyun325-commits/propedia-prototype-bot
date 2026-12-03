/**
 * /dev/map — P14 A-2 진짜 흐림 확인 화면(개발 서버 전용, 사이드바에 넣지 않음, 운영 빌드에 없음).
 * - 흐림 켜기/끄기, 세기(2·4·6px): localStorage 개발 키(DEV_BLUR_KEY)에 저장하고 S13이 들어올 때 읽는다.
 * - 실시간 프레임: requestAnimationFrame 횟수를 1초마다 센다(1초 평균). 지도를 끌어 움직이며 본다.
 * 아래에 S13 지도를 그대로 띄운다(설정을 바꾸면 지도를 다시 그린다).
 */
import { useEffect, useState } from 'react';
import S13MapPage from '../analyze/S13MapPage';
import { BLUR_PX_CHOICES, focusBlurSetting, saveBlurSetting, type FocusBlurSetting } from '../../features/map/flags';

/** 1초 평균 프레임(rAF) */
export function useFps(): number | null {
  const [fps, setFps] = useState<number | null>(null);
  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let start = performance.now();
    const tick = (t: number) => {
      frames++;
      if (t - start >= 1000) {
        setFps(Math.round((frames * 1000) / (t - start)));
        frames = 0;
        start = t;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return fps;
}

export default function MapDevPage() {
  const [v, setV] = useState<FocusBlurSetting>(() => focusBlurSetting());
  const fps = useFps();
  const update = (next: FocusBlurSetting) => {
    saveBlurSetting(next);
    setV(next);
  };
  return (
    <div className="flex h-screen flex-col bg-white font-sans text-ink">
      <header className="flex flex-wrap items-center gap-4 border-b border-border px-6 py-3 text-sm" data-testid="dev-map-controls">
        <h1 className="text-base font-semibold">지도 진짜 흐림 확인(개발)</h1>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            role="switch"
            aria-checked={v.on}
            checked={v.on}
            data-testid="blur-switch"
            onChange={(e) => update({ ...v, on: e.target.checked })}
          />
          MAP_FOCUS_BLUR {v.on ? '켬' : '끔'}
        </label>
        <fieldset className="flex items-center gap-2" disabled={!v.on}>
          <legend className="sr-only">흐림 세기</legend>
          세기
          {BLUR_PX_CHOICES.map((px) => (
            <button
              key={px}
              type="button"
              aria-pressed={v.px === px}
              data-testid={`blur-px-${px}`}
              onClick={() => update({ ...v, px })}
              className={`rounded-full px-3 py-1 ${v.px === px ? 'bg-primary text-white' : 'border border-border'}`}
            >
              {px}px
            </button>
          ))}
        </fieldset>
        <p className="ml-auto tabular-nums" data-testid="fps" aria-live="off">
          프레임 {fps === null ? '측정 중' : `${fps}fps`} (1초 평균)
        </p>
        <p className="w-full text-xs text-ink-muted">
          설정은 이 브라우저의 개발 전용 키에 저장되고, S13 동네 지도가 들어올 때 읽어요. 운영 빌드에서는 늘 꺼져 있어요.
        </p>
      </header>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <S13MapPage key={`${v.on}-${v.px}`} />
      </div>
    </div>
  );
}
