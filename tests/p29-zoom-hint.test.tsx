/**
 * P29 G 줌 안내 말투: "줌 N 이상에서 표시" 같은 줌 숫자 문구가 없고, "지도를 조금 더 확대하면 보여요" + [여기까지 확대]가
 * 그 레이어가 보이는 가장 작은 줌으로 이동 요청을 보낸다(지금 중심 유지 = 줌만). 이미 보이는 줌이면 숨긴다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UI } from '../src/features/map/copy/ui';
import { ZoomHint } from '../src/features/map/panel/ZoomHint';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { zoomEaseTarget } from '../src/features/map/map/zoomTo';

const ZOOM_NUMBER_RE = /줌\s*\d+|줌\s*N|zoom\s*\d+\s*이상/i;

/** 문구 객체의 모든 값(함수면 15를 넣어 부른 결과) */
function allCopy(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (typeof v === 'function') {
    try {
      const r = (v as (...a: unknown[]) => unknown)(15, 15, 15);
      if (typeof r === 'string') out.push(r);
    } catch {
      /* 인자 모양이 다른 함수는 건너뜀 */
    }
  } else if (v && typeof v === 'object') for (const x of Object.values(v)) allCopy(x, out);
  return out;
}

afterEach(() => {
  cleanup();
  useMapStore.setState({ zoom: null, viewRequest: null });
});

describe('P29 G 줌 안내', () => {
  it('지도 문구(copy/ui.ts)에 줌 숫자 문구가 없다', () => {
    const bad = allCopy(UI).filter((t) => ZOOM_NUMBER_RE.test(t));
    expect(bad).toEqual([]);
    expect(UI.infra.zoomHint).toBe('지도를 조금 더 확대하면 보여요');
    expect(UI.reference.zoomHint).toBe('지도를 조금 더 확대하면 보여요');
  });

  it('src/features/map 화면 코드의 문자열에 "줌 N 이상" 문구가 남아 있지 않다(주석 제외)', () => {
    const dir = path.resolve(__dirname, '../src/features/map');
    const bad: string[] = [];
    const walk = (d: string) => {
      for (const f of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, f.name);
        if (f.isDirectory()) walk(p);
        else if (/\.tsx?$/.test(f.name) && !/\.test\./.test(f.name)) {
          const src = fs
            .readFileSync(p, 'utf8')
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/(^|[^:])\/\/.*$/gm, '$1');
          for (const m of src.matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.)*)\1/g)) if (/줌\s*(\d+|\$\{)/.test(m[2]!)) bad.push(`${path.relative(dir, p)}: ${m[2]}`);
        }
      }
    };
    walk(dir);
    expect(bad).toEqual([]);
  });

  it('보이지 않는 줌이면 쉬운 말 + [여기까지 확대], 누르면 그 레이어의 최소 줌으로 이동 요청', () => {
    useMapStore.setState({ zoom: 13.2, viewRequest: null });
    render(<ZoomHint minZoom={15} testId="hint" />);
    const p = screen.getByTestId('hint');
    expect(p.textContent).toContain('지도를 조금 더 확대하면 보여요');
    expect(p.textContent).not.toMatch(ZOOM_NUMBER_RE);
    expect(p.textContent).not.toMatch(/\d/);
    fireEvent.click(screen.getByRole('button', { name: '여기까지 확대' }));
    expect(useMapStore.getState().viewRequest).toMatchObject({ type: 'zoom', zoom: 15 });
  });

  it('이미 보이는 줌이면 문구와 버튼을 숨긴다', () => {
    useMapStore.setState({ zoom: 15 });
    const { container } = render(<ZoomHint minZoom={15} testId="hint" />);
    expect(container.textContent).toBe('');
  });

  it('지도 이동: 지금 줌이 작을 때만 그 줌으로(중심은 넘기지 않음 = 유지)', () => {
    expect(zoomEaseTarget(13, 15)).toEqual({ zoom: 15 });
    expect(zoomEaseTarget(15, 15)).toBeNull();
    expect(zoomEaseTarget(16.5, 15)).toBeNull();
    expect(Object.keys(zoomEaseTarget(10, 17)!)).toEqual(['zoom']);
  });
});
