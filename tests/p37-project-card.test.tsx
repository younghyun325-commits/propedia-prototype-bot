/**
 * P37 D-1 사업 카드: 머리 배지·뜻, 숫자 3개와 "고시에 없음", 원문 쪽 링크 형식(PDF면 #page=, 아니면 글), 단계 줄, 숫자 표 규칙 배지(floors_x_rule),
 * 조감도 link_only는 이미지 요청 0, 관련 고시 목록, 섹션 기본 접힘·요약 줄. 카드 기본 상태 글자 수(P38 글자 예산 기준값)도 잰다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { FutureProjectCard } from '../src/features/map/future/FutureCard';
import { NOT_IN_GOSI, numberRows } from '../src/features/map/future/cardModel';
import { pageLink, stageLine } from '../src/features/map/future/model';
import { PRECISION_HELP, PRECISION_LABEL } from '../src/features/map/future/ids';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { FIXTURE_FILE, projectOf, renderQ, setFuture, stubFeedFetch } from './helpers/futureView';

beforeEach(() => {
  stubFeedFetch();
  setFuture(FIXTURE_FILE());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const file = FIXTURE_FILE();
const A = projectOf(file, 'A');
const B = projectOf(file, 'B');

describe('P37 D-1 머리', () => {
  it('이름·종류·근거 수준 배지(계획 범위)·검토 전, 배지를 포커스하면 뜻', () => {
    renderQ(<FutureProjectCard id={A.id} />);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(A.name);
    expect(screen.getByTestId('future-kind').textContent).toBe('재건축');
    const badge = screen.getByTestId('future-precision');
    expect(badge.textContent).toBe(PRECISION_LABEL.A);
    expect(screen.getByTestId('future-precision-help').hidden).toBe(true);
    act(() => badge.focus());
    expect(screen.getByTestId('future-precision-help').hidden).toBe(false);
    expect(screen.getByTestId('future-precision-help').textContent).toBe(PRECISION_HELP.A);
    expect(screen.getByTestId('future-review').textContent).toBe('검토 전');
  });
  it('B: "동 배치", 누르면 "배치도 기준이에요. 바뀔 수 있어요", 검토 끝', () => {
    renderQ(<FutureProjectCard id={B.id} />);
    fireEvent.click(screen.getByTestId('future-precision'));
    expect(screen.getByTestId('future-precision').textContent).toBe('동 배치');
    expect(screen.getByTestId('future-precision-help').textContent).toBe('배치도 기준이에요. 바뀔 수 있어요');
    expect(screen.getByTestId('future-review').textContent).toBe('검토 끝');
  });
  it('닫기 버튼은 선택을 지운다', () => {
    act(() => useMapStore.setState({ selected: { kind: 'future', id: A.id } }));
    renderQ(<FutureProjectCard id={A.id} />);
    fireEvent.click(screen.getByTestId('future-card-close'));
    expect(useMapStore.getState().selected).toBeNull();
  });
});

describe('P37 D-1 핵심 숫자 3개', () => {
  it('A: 계획 최고 층수·용적률(상한)·세대수, PDF 원문은 #page=n으로 새 창', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    renderQ(<FutureProjectCard id={A.id} />);
    expect(screen.getByTestId('future-stat-floors').textContent).toContain('계획 최고 층수35층원문 4쪽');
    expect(screen.getByTestId('future-stat-far').textContent).toContain('용적률(상한)300%');
    expect(screen.getByTestId('future-stat-households-value').textContent).toBe('1,200세대');
    fireEvent.click(screen.getByTestId('future-stat-floors'));
    expect(open).toHaveBeenCalledWith('https://example.invalid/fixture-view/g-a.pdf#page=4', '_blank', 'noopener,noreferrer');
  });
  it('B: 최고 동 층수(동 층수 중 가장 높은 값)', () => {
    renderQ(<FutureProjectCard id={B.id} />);
    expect(screen.getByTestId('future-stat-floors').textContent).toContain('최고 동 층수25층');
  });
  it('값이 없으면 그 칸에 "고시에 없음"(누를 수 없음)', () => {
    const f = FIXTURE_FILE();
    f.projects = f.projects.map((p) => (p.id === A.id ? { ...p, numbers: { ...p.numbers, households: null, far_percent: null } } : p));
    setFuture(f);
    renderQ(<FutureProjectCard id={A.id} />);
    expect(screen.getByTestId('future-stat-households-value').textContent).toBe(NOT_IN_GOSI);
    expect(screen.getByTestId('future-stat-far').tagName).toBe('DIV');
    expect(screen.getByTestId('future-stat-far').dataset.tone).toBe('muted');
  });
  it('원문 쪽 링크 형식: PDF면 #page=, 아니면 주소 + 쪽 번호 글, 주소가 없으면 글만', () => {
    expect(pageLink('https://x.invalid/a.pdf', 4)).toEqual({ href: 'https://x.invalid/a.pdf#page=4', pageText: '원문 4쪽', pdf: true });
    expect(pageLink('https://x.invalid/view?id=1', 2)).toEqual({ href: 'https://x.invalid/view?id=1', pageText: '원문 2쪽', pdf: false });
    expect(pageLink(null, 7)).toEqual({ href: null, pageText: '원문 7쪽', pdf: false });
  });
});

describe('P37 D-1 접히는 섹션', () => {
  it('기본 접힘 + 제목 줄 요약(단계·숫자·조감도·관련 고시)', async () => {
    renderQ(<FutureProjectCard id={A.id} />);
    for (const id of ['future-acc-stage', 'future-acc-numbers', 'future-acc-renderings', 'future-acc-gosi']) {
      expect(screen.getByTestId(id).dataset.open).toBe('0');
      expect(screen.getByTestId(`${id}-head`).getAttribute('aria-expanded')).toBe('false');
    }
    expect(screen.getByTestId('future-acc-stage-summary').textContent).toBe('지금: 정비구역 지정·정비계획 결정');
    expect(screen.getByTestId('future-acc-numbers-summary').textContent).toBe('숫자 4개 · 모두 원문 쪽 있음');
    expect(screen.getByTestId('future-acc-renderings-summary').textContent).toBe('링크 1개');
    await waitFor(() => expect(screen.getByTestId('future-acc-gosi-summary').textContent).toBe('고시 1건'));
    expect(screen.getByTestId('future-card-notice').textContent).toBe('계획은 바뀔 수 있어요. 정확한 내용은 원문에서 확인하세요.');
  });
  it('단계 줄: 지나온 단계·지금·남은 단계(목록 이름 그대로)', () => {
    renderQ(<FutureProjectCard id={A.id} />);
    fireEvent.click(screen.getByTestId('future-acc-stage-head'));
    const li = screen.getByTestId('future-stages').querySelectorAll('li');
    expect([...li].map((x) => x.dataset.state)).toEqual(stageLine('재건축', A.stage_index).map((s) => s.state));
    expect([...li].slice(0, 3).map((x) => x.dataset.state)).toEqual(['done', 'done', 'current']);
    expect(li[2]!.getAttribute('aria-current')).toBe('step');
    expect(li[2]!.textContent).toContain('정비구역 지정·정비계획 결정');
  });
  it('숫자 표: 항목·값·원문·검토, 층수 × 규칙 높이는 규칙 배지(확인 전), 구역 면적은 고시 값만', () => {
    renderQ(<FutureProjectCard id={A.id} />);
    fireEvent.click(screen.getByTestId('future-acc-numbers-head'));
    const rows = screen.getAllByTestId('future-number-row');
    expect(rows.map((r) => r.dataset.key)).toEqual(['max_floors', 'far_percent', 'households', 'area_m2', 'height-zone']);
    expect(rows[3]!.textContent).toContain('9,400㎡');
    const h = screen.getByTestId('future-height-rule');
    expect(h.textContent).toContain('높이 약 105m(층수 × 층고 3m, 확인 전)');
    expect(screen.getByTestId('future-height-rule-mark').getAttribute('data-calc-rules')).toBe('future.floor_height_m');
    expect(h.querySelector('[data-rule-mark="unverified"]')).not.toBeNull();
    for (const r of rows) expect(r.textContent).toContain('검토 전');
    expect(screen.getAllByTestId('future-page-link')[0]!.getAttribute('href')).toBe('https://example.invalid/fixture-view/g-a.pdf#page=4');
  });
  it('B 숫자 표: 고시 높이(m)가 있는 동은 규칙 배지 없이, 층수만 있는 동은 규칙 배지, 원문 주소가 PDF가 아니면 쪽 번호는 글', () => {
    const rows = numberRows(B, file.floor_height_rule);
    expect(rows.filter((r) => r.heightRule).map((r) => r.key)).toEqual(['height-d102', 'height-d103']);
    renderQ(<FutureProjectCard id={B.id} />);
    fireEvent.click(screen.getByTestId('future-acc-numbers-head'));
    const link = screen.getAllByTestId('future-page-link')[0]!;
    expect(link.getAttribute('href')).toBe('https://example.invalid/fixture-view/g-b');
    expect(link.dataset.pdf).toBe('0');
    expect(link.textContent).toMatch(/^원문 \d+쪽$/);
  });
  it('조감도 link_only: 출처 카드(제목·기관·날짜·원문에서 보기 새 창), 이미지를 불러오지 않는다', () => {
    renderQ(<FutureProjectCard id={A.id} />);
    fireEvent.click(screen.getByTestId('future-acc-renderings-head'));
    const card = screen.getByTestId('future-rendering');
    expect(card.dataset.rights).toBe('link_only');
    expect(card.querySelector('img')).toBeNull();
    expect(document.querySelectorAll('img').length).toBe(0);
    const a = screen.getByTestId('future-rendering-link');
    expect([a.getAttribute('target'), a.getAttribute('rel')]).toEqual(['_blank', 'noopener noreferrer']);
    expect(card.textContent).toContain('2026.09.03');
  });
  it('관련 고시: 피드에서 이 사업의 고시(날짜 최신순), 누르면 고시 탭으로', async () => {
    renderQ(<FutureProjectCard id={A.id} />);
    fireEvent.click(screen.getByTestId('future-acc-gosi-head'));
    await waitFor(() => expect(screen.getAllByTestId('future-gosi-item')).toHaveLength(1));
    fireEvent.click(screen.getByTestId('future-gosi-item'));
    expect(useMapStore.getState().panelTab).toBe('notices');
  });
  it('카드 기본 상태 글자 수(머리 + 숫자 3개 + 섹션 요약 줄, 공백 제외) — P38 글자 예산 기준값', async () => {
    const r = renderQ(<FutureProjectCard id={A.id} />);
    await waitFor(() => expect(screen.getByTestId('future-acc-gosi-summary').textContent).toBe('고시 1건'));
    const n = (r.container.textContent ?? '').replace(/\s/g, '').length;
    console.log(`[P37 G] 사업 카드(A) 기본 상태 글자 수 ${n}`);
    expect(n).toBeGreaterThan(50);
    expect(n).toBeLessThan(400);
  });
});
