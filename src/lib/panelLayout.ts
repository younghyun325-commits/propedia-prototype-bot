/**
 * P28 양쪽 패널 너비 맞추기(순수 함수). 창이 좁아 가운데(본문·지도의 가려지지 않은 영역)가 최소 폭보다 좁아지면
 * 오른쪽 패널부터 그 최솟값까지 줄이고, 그래도 모자라면 왼쪽 패널을 줄인다. 저장된 너비는 바꾸지 않고 보이는 너비만.
 */
export const MIN_CONTENT_W = 400;

export interface PanelFitInput {
  /** 두 패널과 가운데를 합친 전체 폭 */
  available: number;
  /** 왼쪽 패널 너비(접혔거나 없으면 그 폭, 예: 접힌 막대 40) */
  left: number;
  right: number;
  leftMin: number;
  rightMin: number;
  /** 왼쪽·오른쪽을 줄일 수 있는지(접힌 막대·없는 패널은 false) */
  leftResizable?: boolean;
  rightResizable?: boolean;
  /** 가운데 최소 폭(기본 400) */
  minContent?: number;
  /** 패널 말고도 빼야 하는 폭(지도 패널 사이 여백 등) */
  extra?: number;
}

export function fitPanels(x: PanelFitInput): { left: number; right: number; content: number } {
  const minContent = x.minContent ?? MIN_CONTENT_W;
  const extra = x.extra ?? 0;
  let left = x.left;
  let right = x.right;
  let over = left + right + extra + minContent - x.available;
  if (over > 0 && x.rightResizable !== false) {
    const cut = Math.min(over, Math.max(0, right - x.rightMin));
    right -= cut;
    over -= cut;
  }
  if (over > 0 && x.leftResizable !== false) {
    const cut = Math.min(over, Math.max(0, left - x.leftMin));
    left -= cut;
  }
  return { left, right, content: x.available - left - right - extra };
}

/** P28 패널 손잡이(ResizeHandle) 키보드 조작 */
export const clampWidth = (w: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(w)));

/** 키 하나로 바뀌는 너비(순수 함수, 테스트용). null = 너비를 바꾸지 않는 키 */
export function keyWidth(
  key: string,
  shift: boolean,
  x: { side: 'left' | 'right'; width: number; min: number; max: number },
): number | null {
  const step = shift ? 64 : 16;
  // → = 손잡이를 오른쪽으로: 왼쪽 패널은 넓어지고 오른쪽 패널은 좁아진다
  const dir = x.side === 'left' ? 1 : -1;
  if (key === 'ArrowRight') return clampWidth(x.width + dir * step, x.min, x.max);
  if (key === 'ArrowLeft') return clampWidth(x.width - dir * step, x.min, x.max);
  if (key === 'Home') return x.min;
  if (key === 'End') return x.max;
  return null;
}

