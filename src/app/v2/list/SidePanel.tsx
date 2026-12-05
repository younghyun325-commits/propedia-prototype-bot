/**
 * DS14-A A1(D616) 지도 오른쪽 옆 칸 틀 하나 — 개발 계획 패널(DS12-C C1)과 단지 사이드바가 같은 자리 · 같은 틀을 쓴다(둘이 동시에 열리지 않음 — ListV2).
 * 데스크톱 = 지도 오른쪽 400px(지도 단추 상자 아래부터 바닥까지), 좁은 창 = 아래 시트(처음 절반, 손잡이를 위로 끌면 전체 · 아래로 끌면 절반 → 닫기).
 * 닫기: ✕ · Esc(다른 Esc 처리보다 먼저). 모양은 planPanel.css(.v2pp*) 그대로.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import './planPanel.css';

export interface SidePanelProps {
  desktop: boolean;
  onClose: () => void;
  /** 머리 줄 왼쪽(제목·탭) */
  head: ReactNode;
  children: ReactNode;
  closeLabel: string;
  growLabel: string;
  shrinkLabel: string;
  testId: string;
  closeTestId: string;
  handleTestId: string;
  /** 대화 상자 이름(aria-labelledby 대신 글) */
  label?: string;
  labelledBy?: string;
  /** 열리면 ✕로 포커스(안쪽이 따로 포커스를 옮기면 false) */
  focusClose?: boolean;
  /** 좁은 창에서 지도 구역 카드가 열린 동안 시트를 낮게(D538) */
  low?: boolean;
  className?: string;
  data?: Record<string, string | undefined>;
}

export default function SidePanel({ desktop, onClose, head, children, closeLabel, growLabel, shrinkLabel, testId, closeTestId, handleTestId, label, labelledBy, focusClose = true, low = false, className, data }: SidePanelProps) {
  const [full, setFull] = useState(false);
  const [top, setTop] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  // Esc = 닫기(다른 Esc 처리보다 먼저)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  useEffect(() => {
    if (focusClose) closeRef.current?.focus({ preventScroll: true });
    // 처음 열릴 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 데스크톱: 위 끝 = 지도 단추 상자(확대·축소 포함) 아래
  useLayoutEffect(() => {
    if (!desktop) return;
    const root = boxRef.current?.closest('.v2l');
    const ctrl = root?.querySelector('.v2l-mapright');
    if (!root || !ctrl) return;
    // DS16: 확대·축소는 지도 단추 상자 왼쪽 옆으로 — 위 끝 = 지도 단추 상자(접힌 상태) 아래 + 12px, 펼치면 같이 내려감
    const legend = ctrl.firstElementChild ?? ctrl;
    const place = () => setTop(Math.round(legend.getBoundingClientRect().bottom - root.getBoundingClientRect().top + 12));
    place();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    ro?.observe(ctrl);
    if (legend !== ctrl) ro?.observe(legend);
    return () => ro?.disconnect();
  }, [desktop]);

  // 좁은 창: 손잡이를 위로 끌면 전체, 아래로 끌면 절반 → 닫기
  const drag = useRef<number | null>(null);
  const onDown = (e: React.PointerEvent) => {
    drag.current = e.clientY;
  };
  const onUp = (e: React.PointerEvent) => {
    if (drag.current === null) return;
    const dy = e.clientY - drag.current;
    drag.current = null;
    if (dy < -40) setFull(true);
    else if (dy > 40) {
      if (full) setFull(false);
      else onClose();
    }
  };

  return (
    <div
      ref={boxRef}
      className={`v2pp ${desktop ? 'v2pp--desk' : 'v2pp--mob'}${className ? ` ${className}` : ''}`}
      data-full={!desktop && full ? '1' : undefined}
      data-low={!desktop && low && !full ? '1' : undefined}
      style={desktop && top !== null ? { top } : undefined}
      role="dialog"
      aria-modal="false"
      aria-label={label}
      aria-labelledby={labelledBy}
      data-testid={testId}
      {...data}
    >
      {!desktop && (
        <button type="button" className="v2pp-handle" aria-label={full ? shrinkLabel : growLabel} onClick={() => setFull((f) => !f)} onPointerDown={onDown} onPointerUp={onUp} data-testid={handleTestId}>
          <i aria-hidden="true" />
        </button>
      )}
      <div className="v2pp-head">
        {head}
        <button ref={closeRef} type="button" className="v2pp-x" aria-label={closeLabel} onClick={onClose} data-testid={closeTestId}>
          ✕
        </button>
      </div>
      {children}
    </div>
  );
}
