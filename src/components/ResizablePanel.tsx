/**
 * P28 패널 너비 조절(요청 2). ResizeHandle = 패널 가장자리 8px 손잡이(role="separator"), ResizablePanel = 너비 상자 + 손잡이.
 * - 마우스: 손잡이를 끌면 너비가 바뀐다(setPointerCapture로 끄는 동안 지도·본문이 움직이지 않게, user-select 끔).
 *   끄는 동안은 requestAnimationFrame마다 onWidth(w, false), 놓을 때 onWidth(w, true) 한 번.
 * - 키보드: ←/→ 16px, Shift+←/→ 64px(→ = 손잡이를 오른쪽으로), Home 최소·End 최대, Enter 접기/펼치기.
 * - 더블클릭: 기본 너비. aria-valuemin/max/now = 너비(px).
 * side: 패널이 본문의 어느 쪽에 있는지. 'left' 패널은 손잡이가 오른쪽 가장자리, 'right' 패널은 왼쪽 가장자리.
 */
import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { clampWidth as clamp, keyWidth } from '../lib/panelLayout';

export interface ResizeHandleProps {
  side: 'left' | 'right';
  width: number;
  min: number;
  max: number;
  defaultWidth: number;
  collapsed?: boolean;
  /** final = 끌기를 놓았거나 키보드·더블클릭으로 바꿈 */
  onWidth: (w: number, final: boolean) => void;
  onCollapsedChange?: (collapsed: boolean) => void;
  label: string;
  controls?: string;
  className?: string;
  style?: CSSProperties;
  testId?: string;
}

export function ResizeHandle(p: ResizeHandleProps) {
  const drag = useRef<{ x: number; w: number; id: number; last: number } | null>(null);
  const raf = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
      document.body.style.removeProperty('user-select');
    },
    [],
  );

  const widthAt = (clientX: number) => {
    const d = drag.current!;
    const dx = clientX - d.x;
    return clamp(p.side === 'left' ? d.w + dx : d.w - dx, p.min, p.max);
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (p.collapsed || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, w: p.width, id: e.pointerId, last: p.width };
    document.body.style.setProperty('user-select', 'none');
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    e.stopPropagation();
    drag.current.last = widthAt(e.clientX);
    if (raf.current === null)
      raf.current = requestAnimationFrame(() => {
        raf.current = null;
        if (drag.current) p.onWidth(drag.current.last, false);
      });
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    const w = widthAt(e.clientX);
    drag.current = null;
    if (raf.current !== null) {
      cancelAnimationFrame(raf.current);
      raf.current = null;
    }
    document.body.style.removeProperty('user-select');
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    p.onWidth(w, true);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      p.onCollapsedChange?.(!p.collapsed);
      return;
    }
    if (p.collapsed) return;
    const w = keyWidth(e.key, e.shiftKey, p);
    if (w === null) return;
    e.preventDefault();
    p.onWidth(w, true);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={p.label}
      aria-controls={p.controls}
      aria-valuemin={p.min}
      aria-valuemax={p.max}
      aria-valuenow={p.collapsed ? p.min : p.width}
      tabIndex={0}
      data-testid={p.testId}
      data-collapsed={p.collapsed ? 'true' : 'false'}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={() => !p.collapsed && p.onWidth(p.defaultWidth, true)}
      onKeyDown={onKeyDown}
      title={`${p.label} — 끌어서 조절, 두 번 누르면 기본 너비`}
      className={`resize-handle group absolute top-0 z-10 h-full w-2 touch-none outline-none ${p.collapsed ? 'cursor-default' : 'cursor-col-resize'} ${p.className ?? ''}`}
      style={p.style}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-primary opacity-0 transition-opacity group-hover:opacity-60 group-focus-visible:opacity-100"
      />
    </div>
  );
}

/** 본문과 나란히 놓이는 패널(분석 화면 사이드바·요약 패널): 너비 상자 + 가장자리 손잡이. 루트에 @container */
export function ResizablePanel({
  children,
  className,
  style,
  handle,
  handleHidden = false,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  handle: Omit<ResizeHandleProps, 'className' | 'style'>;
  /** 패널이 본문 옆이 아니라 아래로 내려간 폭(1024 미만)에서는 손잡이를 두지 않는다 */
  handleHidden?: boolean;
}) {
  return (
    <div className={`@container relative ${className ?? ''}`} style={style}>
      {children}
      {!handleHidden && <ResizeHandle {...handle} className={handle.side === 'left' ? '-right-1' : '-left-1'} />}
    </div>
  );
}
