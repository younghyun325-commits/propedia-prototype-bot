/**
 * P28 패널 너비 손잡이(src/components/ResizablePanel.tsx ResizeHandle): 키보드(←/→ 16px, Shift 64px, Home/End),
 * aria 값, 최소·최대, 더블클릭 기본값, Enter 접기/펼치기. 그리고 분석 화면 사이드바·요약 패널에 손잡이가 붙는다.
 */
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ResizeHandle } from '../src/components/ResizablePanel';
import { keyWidth } from '../src/lib/panelLayout';

afterEach(cleanup);

function Harness({ side, start = 300 }: { side: 'left' | 'right'; start?: number }) {
  const [w, setW] = useState(start);
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div>
      <div id="panel" style={{ width: w }} data-testid="panel" data-collapsed={String(collapsed)} />
      <ResizeHandle
        side={side}
        width={w}
        min={220}
        max={480}
        defaultWidth={320}
        collapsed={collapsed}
        onWidth={(v) => setW(v)}
        onCollapsedChange={setCollapsed}
        label="왼쪽 패널 너비"
        controls="panel"
      />
    </div>
  );
}

const sep = () => screen.getByRole('separator', { name: '왼쪽 패널 너비' });
const now = () => Number(sep().getAttribute('aria-valuenow'));

describe('P28 ResizeHandle', () => {
  it('aria: separator·세로·min/max/now·controls·포커스 가능', () => {
    render(<Harness side="left" />);
    const s = sep();
    expect(s.getAttribute('aria-orientation')).toBe('vertical');
    expect(s.getAttribute('aria-valuemin')).toBe('220');
    expect(s.getAttribute('aria-valuemax')).toBe('480');
    expect(now()).toBe(300);
    expect(s.getAttribute('aria-controls')).toBe('panel');
    expect(s.tabIndex).toBe(0);
  });

  it('왼쪽 패널: → 넓게 16px, Shift+→ 64px, ← 좁게', () => {
    render(<Harness side="left" />);
    fireEvent.keyDown(sep(), { key: 'ArrowRight' });
    expect(now()).toBe(316);
    fireEvent.keyDown(sep(), { key: 'ArrowRight', shiftKey: true });
    expect(now()).toBe(380);
    fireEvent.keyDown(sep(), { key: 'ArrowLeft' });
    expect(now()).toBe(364);
  });

  it('오른쪽 패널: ← 넓게(손잡이를 왼쪽으로)', () => {
    render(<Harness side="right" />);
    fireEvent.keyDown(sep(), { key: 'ArrowLeft' });
    expect(now()).toBe(316);
    fireEvent.keyDown(sep(), { key: 'ArrowRight', shiftKey: true });
    expect(now()).toBe(252);
  });

  it('최소·최대에서 멈추고 Home/End는 끝값', () => {
    render(<Harness side="left" start={470} />);
    fireEvent.keyDown(sep(), { key: 'ArrowRight', shiftKey: true });
    expect(now()).toBe(480);
    fireEvent.keyDown(sep(), { key: 'Home' });
    expect(now()).toBe(220);
    fireEvent.keyDown(sep(), { key: 'ArrowLeft' });
    expect(now()).toBe(220);
    fireEvent.keyDown(sep(), { key: 'End' });
    expect(now()).toBe(480);
  });

  it('더블클릭하면 기본 너비', () => {
    render(<Harness side="left" start={450} />);
    fireEvent.doubleClick(sep());
    expect(now()).toBe(320);
  });

  it('Enter로 접고 다시 Enter로 편다(접힌 동안 화살표는 무시)', () => {
    render(<Harness side="left" />);
    fireEvent.keyDown(sep(), { key: 'Enter' });
    expect(screen.getByTestId('panel').dataset.collapsed).toBe('true');
    expect(sep().dataset.collapsed).toBe('true');
    fireEvent.keyDown(sep(), { key: 'ArrowRight' });
    fireEvent.keyDown(sep(), { key: 'Enter' });
    expect(screen.getByTestId('panel').dataset.collapsed).toBe('false');
    expect(now()).toBe(300);
  });

  it('keyWidth: 너비를 바꾸지 않는 키는 null', () => {
    expect(keyWidth('a', false, { side: 'left', width: 300, min: 220, max: 480 })).toBeNull();
    expect(keyWidth('ArrowRight', false, { side: 'right', width: 300, min: 220, max: 480 })).toBe(284);
  });
});
