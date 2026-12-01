/**
 * A11a-2 I 운영자 통화 결과 입력 부품: 결과별 칸 펼침 · 복창 체크 전 저장 비활성 · 금액 미리보기 · 스키마 오류 표시 · 막힘 띠 문구 · 타이머 · Tab 순서 ·
 * 대표자명 0 · tel: 링크 0 · a11y.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import CallResultForm, { type CallResultFormProps } from '../../../src/app/ops/CallResultForm';
import { CALL_BLOCK_TEXT } from '../../../src/engine/calls/canPlaceCall';
import { OPS_COPY as C, OUTCOME_LABEL, firstPhone } from '../../../src/app/ops/opsCopy';
import { RESULT_ERRORS, type CallResult } from '../../../src/engine/calls/resultSchema';
import { forbiddenIn } from '../../../src/lib/wording';

afterEach(() => cleanup());
let nowMs = Date.parse('2026-12-02T05:00:00Z'); // 서울 14:00
const clock = () => new Date(nowMs);

function setup(over: Partial<CallResultFormProps> = {}) {
  const onSave = vi.fn<(r: CallResult) => void>();
  const props: CallResultFormProps = {
    broker: { name: '대치좋은부동산', reg_no: '11680-2020-00001', phone: '02-555-1234(대표) 메모' },
    counts: { today: 0, week: 1 },
    canPlace: { ok: true },
    scriptLines: ['안녕하세요.', '은마 30평대 매물이 있나요?'],
    areaBand: '30',
    clock,
    onSave,
    ...over,
  };
  const r = render(<CallResultForm {...props} />);
  return { ...r, onSave };
}
const pickOutcome = (o: keyof typeof OUTCOME_LABEL) => fireEvent.click(within(screen.getByTestId('ops-outcome')).getByLabelText(OUTCOME_LABEL[o]));
const save = () => screen.getByTestId('ops-save') as HTMLButtonElement;

describe('A11a-2 CallResultForm', () => {
  it('결과를 고르기 전에는 저장 비활성, 응답일 때만 매물 칸이 펼쳐짐', () => {
    setup();
    expect(save().disabled).toBe(true);
    expect(screen.queryByTestId('ops-answered')).toBeNull();
    pickOutcome('no_answer');
    expect(screen.queryByTestId('ops-answered')).toBeNull();
    expect(save().disabled).toBe(false);
    pickOutcome('answered');
    expect(screen.getByTestId('ops-answered')).toBeTruthy();
    expect(screen.queryByTestId('ops-asking')).toBeNull();
    fireEvent.click(within(screen.getByTestId('ops-listing')).getByLabelText(C.listingYes));
    expect(screen.getByTestId('ops-asking')).toBeTruthy();
  });

  it('호가 미리보기 · 복창 체크 전 저장 비활성 → 체크하면 저장, 저장될 값 = 원 단위', () => {
    const { onSave } = setup();
    pickOutcome('answered');
    fireEvent.click(within(screen.getByTestId('ops-listing')).getByLabelText(C.listingYes));
    fireEvent.change(screen.getByTestId('ops-asking-input'), { target: { value: '15억5천' } });
    expect(screen.getByTestId('ops-asking-preview').textContent).toBe('15억 5,000만 원');
    expect(save().disabled).toBe(true);
    expect(screen.getByTestId('ops-readback-needed').textContent).toBe(C.readbackNeeded);
    fireEvent.click(screen.getByTestId('ops-readback'));
    expect(save().disabled).toBe(false);
    fireEvent.click(save());
    const r = onSave.mock.calls[0]![0];
    expect(r).toMatchObject({ outcome: 'answered', listing_exists: 'yes', asking_min: 1_550_000_000, asking_max: 1_550_000_000, asking_readback_ok: true, area_band: '30', source: 'human', called_at: '2026-12-02T14:00:00+09:00' });
    expect(screen.getByTestId('ops-saved').textContent).toContain('1550000000');
  });

  it('호가를 고치면 복창 체크가 풀림 · 읽지 못한 글이면 저장 비활성 + 이유', () => {
    setup();
    pickOutcome('answered');
    fireEvent.click(within(screen.getByTestId('ops-listing')).getByLabelText(C.listingYes));
    fireEvent.change(screen.getByTestId('ops-asking-input'), { target: { value: '15~16억' } });
    expect(screen.getByTestId('ops-asking-preview').textContent).toBe('15억 원 ~ 16억 원');
    fireEvent.click(screen.getByTestId('ops-readback'));
    fireEvent.change(screen.getByTestId('ops-asking-input'), { target: { value: '15~17억' } });
    expect((screen.getByTestId('ops-readback') as HTMLInputElement).checked).toBe(false);
    fireEvent.change(screen.getByTestId('ops-asking-input'), { target: { value: '많이' } });
    expect(screen.getByTestId('ops-asking-preview').textContent).toContain('금액으로 읽지 못했어요');
    expect(save().disabled).toBe(true);
  });

  it('스키마 오류는 알림으로 보임(평형 코드가 틀린 경우 — 칸끼리 규칙은 부품이 칸을 비워 보내 걸리지 않음)', () => {
    const { onSave } = setup({ areaBand: 'nope' });
    pickOutcome('busy');
    fireEvent.click(save());
    expect(onSave).not.toHaveBeenCalled();
    const box = screen.getByTestId('ops-errors');
    expect(box.getAttribute('role')).toBe('alert');
    expect(box.querySelector('[data-path="area_band"]')).toBeTruthy();
    expect(box.textContent).not.toContain(RESULT_ERRORS.notAnsweredFields);
  });

  it('응답이 아니면 매물 칸을 비워 저장(칸끼리 규칙 통과)', () => {
    const { onSave } = setup();
    pickOutcome('answered');
    fireEvent.click(within(screen.getByTestId('ops-listing')).getByLabelText(C.listingNo));
    pickOutcome('callback');
    fireEvent.change(screen.getByTestId('ops-visit'), { target: { value: '내일 오전' } });
    fireEvent.click(save());
    expect(onSave.mock.calls[0]![0]).toMatchObject({ outcome: 'callback', listing_exists: 'unknown', tenant_status: 'unknown', visit_slots: '내일 오전' });
  });

  it('막힘 띠: 통과면 "걸 수 있어요", 막힘이면 이유 문장 목록', () => {
    setup({ canPlace: { ok: false, blocks: ['OUTSIDE_HOURS', 'HOLIDAY_DATA_MISSING'] } });
    const band = screen.getByTestId('ops-can-place');
    expect(band.getAttribute('data-ok')).toBe('0');
    expect([...band.querySelectorAll('li')].map((l) => l.textContent)).toEqual([CALL_BLOCK_TEXT.OUTSIDE_HOURS, CALL_BLOCK_TEXT.HOLIDAY_DATA_MISSING]);
    cleanup();
    setup();
    expect(screen.getByTestId('ops-can-place').textContent).toContain(C.canCall);
  });

  it('타이머: 시작 → 시간이 흐름 → 멈춤 값이 duration_sec', () => {
    vi.useFakeTimers();
    try {
      const { onSave } = setup();
      fireEvent.click(screen.getByTestId('ops-timer-toggle'));
      nowMs += 95_000;
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(screen.getByTestId('ops-timer-value').textContent).toBe('01:35');
      fireEvent.click(screen.getByTestId('ops-timer-toggle'));
      nowMs += 30_000;
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByTestId('ops-timer-value').textContent).toBe('01:35');
      pickOutcome('no_answer');
      fireEvent.click(save());
      expect(onSave.mock.calls[0]![0].duration_sec).toBe(95);
    } finally {
      vi.useRealTimers();
    }
  });

  it('Tab 순서 = 화면 순서(양수 tabIndex 없음): 수신 거부 → 대본 → 타이머 → 결과 → 매물 → 호가 → 복창 → 저장', () => {
    const { container } = setup();
    pickOutcome('answered');
    fireEvent.click(within(screen.getByTestId('ops-listing')).getByLabelText(C.listingYes));
    fireEvent.change(screen.getByTestId('ops-asking-input'), { target: { value: '16억' } });
    expect([...container.querySelectorAll('[tabindex]')].filter((e) => Number(e.getAttribute('tabindex')) > 0)).toEqual([]);
    const order = ['ops-opt-out', 'ops-script', 'ops-timer-toggle', 'ops-outcome', 'ops-listing', 'ops-asking-input', 'ops-readback', 'ops-save'].map((t) => screen.getByTestId(t));
    for (let i = 1; i < order.length; i++) expect(order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('전화번호는 글자(첫 번호만) · tel: 링크 0 · 대표자 칸 없음 · 금지어 0', () => {
    const { container } = setup();
    expect(screen.getByTestId('ops-broker-phone').textContent).toBe(firstPhone('02-555-1234(대표) 메모'));
    expect(container.querySelectorAll('a[href^="tel:"]').length).toBe(0);
    expect(container.querySelectorAll('a').length).toBe(0);
    expect(container.textContent).not.toMatch(/대표자/);
    expect(forbiddenIn(container.textContent ?? '')).toEqual([]);
  });

  it('수신 거부 등록은 화면 상태만', () => {
    const onOptOut = vi.fn();
    setup({ onOptOut });
    fireEvent.click(screen.getByTestId('ops-opt-out'));
    expect(onOptOut).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('ops-opt-out').textContent).toBe(C.optOutDone);
  });

  it('a11y 위반 0(응답 칸 펼친 상태)', async () => {
    const { container } = setup({ canPlace: { ok: false, blocks: ['CALLS_DISABLED'] } });
    pickOutcome('answered');
    fireEvent.click(within(screen.getByTestId('ops-listing')).getByLabelText(C.listingYes));
    fireEvent.change(screen.getByTestId('ops-asking-input'), { target: { value: '16억' } });
    const r = await axe(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations).toEqual([]);
  });
});
