// @vitest-environment jsdom
/**
 * P37 D-3 카드·범례·고지·사업 목록 문구에 가격·시세 영향·판단 말이 없다. 금지어 목록에 호재·유망·수혜가 있다(이번에 더할 것 없음 — P8에서 이미 있음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FORBIDDEN_WORDS, forbiddenIn } from '../src/lib/wording';
import { FutureProjectCard, FutureNearby, FutureSection } from '../src/features/map/future/FutureCard';
import { FutureLegendRows } from '../src/features/map/future/FutureLayer';
import { FutureNotice } from '../src/features/map/future/Notice';
import { FIXTURE_FILE, REAL_FILE, projectOf, renderQ, setFuture, stubFeedFetch } from './helpers/futureView';

/** 미래 사업 화면에 쓰면 안 되는 가격·영향 말(금지어 목록 밖의 넓은 검사) */
const PRICE_WORDS = ['가격', '시세', '영향', '오를', '상승', '수익', '프리미엄', '기대'];

beforeEach(() => stubFeedFetch());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P37 D-3 금지어', () => {
  it('금지어 목록에 호재·유망·수혜가 있다', () => {
    for (const w of ['호재', '유망', '수혜']) expect(FORBIDDEN_WORDS as readonly string[]).toContain(w);
  });
  it('카드(펼친 상태)·범례·고지·1km 줄·자료 대기 줄 글자에 금지어·가격 말이 없다', () => {
    setFuture(FIXTURE_FILE());
    const texts: string[] = [];
    for (const p of FIXTURE_FILE().projects) {
      const r = renderQ(createElement(FutureProjectCard, { id: p.id }));
      for (const h of screen.getAllByRole('button', { expanded: false })) fireEvent.click(h);
      texts.push(r.container.textContent ?? '');
      cleanup();
    }
    texts.push(render(createElement(FutureLegendRows, { floorRule: { m: 3, verified: false } })).container.textContent ?? '');
    texts.push(render(createElement(FutureNotice, { projects: [projectOf(FIXTURE_FILE(), 'A')], insets: { top: 0, right: 0, bottom: 0, left: 0 } })).container.textContent ?? '');
    texts.push(render(createElement(FutureNearby, { point: [127.0305, 37.5045] })).container.textContent ?? '');
    setFuture(REAL_FILE(), 'none', { projectKeys: { 'project:1': 'apgujeong-6-1-hanyang7' } });
    texts.push(renderQ(createElement(FutureSection, { featureId: 'project:1' })).container.textContent ?? '');
    const all = texts.join('\n');
    expect(all.length).toBeGreaterThan(200);
    // 가상 사업 이름의 "[가상]" 접두는 고유명사 자리(검사에서 뺌)
    const body = all.replaceAll('[가상]', '');
    expect(forbiddenIn(body)).toEqual([]);
    for (const w of PRICE_WORDS) expect(body, w).not.toContain(w);
  });
  it('미래 화면 소스 문구에도 없다(주석 제외)', () => {
    const dir = path.join(process.cwd(), 'src', 'features', 'map', 'future');
    for (const f of fs.readdirSync(dir)) {
      const code = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      expect(forbiddenIn(code), f).toEqual([]);
      for (const w of ['호재', '유망', '수혜', '시세', '가격']) expect(code, `${f} ${w}`).not.toContain(w);
    }
  });
});
