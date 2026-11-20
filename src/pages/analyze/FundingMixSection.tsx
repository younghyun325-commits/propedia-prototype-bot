/**
 * P15 S09 "대출을 얼마나 쓸까요?" — 자금 구성 도우미.
 * 대출 액수별 결과를 나란히 보여 줄 뿐 하나를 고르지 않는다. 사용자가 행을 누르면 그 행을 funding.chosen에 저장한다.
 * 표지는 사실만(대출 없음·최대 대출·보유 자산을 모두 쓰는 경우·지금 고른 대출·조건 만족).
 * 그래프는 축 하나짜리 두 칸(월 상환액 / 필요 연 상승률)이 가로축(대출 합계)을 같이 쓴다(이중 축을 쓰지 않음).
 */
import RuleMark from '../../components/RuleMark';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MoneyInput, PendingNote } from '../../components/form';
import { focusRing } from '../../components/form/styles';
import { roundMonthly } from '../../engine/finance';
import { BASIS_TEXT, type FundingMixValue, type MixRow } from '../../engine/fundingMix';
import type { Rule } from '../../data/types';
import { pendingLabels } from '../../lib/fundingModel';
import {
  CHOSEN_NONE_TEXT,
  CHOSEN_STALE_TEXT,
  chosenLine,
  type FundingMixModel,
} from '../../lib/fundingMixModel';
import { formatMan, formatManShort } from '../../lib/money';
import { INDEX_LABEL, INDEX_NOTES, signedPct } from '../../lib/benchmark';
import { getScreen } from '../../screens';
import { useAnalysisStore, type FundingMixInputs } from '../../store/analysis';
import { WarningsList } from './parts';
import MoneyTermsNote from '../../components/MoneyTermsNote';
import { ASSETS_LEFT_HEAD, ASSETS_LEFT_NOTE } from '../../config/glossary';
import TermText from '../../components/TermText';

const pct1 = (r: number | null) => (r === null ? '—' : `${(r * 100).toFixed(1)}%`);
const pct2 = (r: number | null) => (r === null ? '—' : `${(r * 100).toFixed(2)}%`);

const EMPTY_MIX: FundingMixInputs = {};

export const MIX_TITLE = '대출을 얼마나 쓸까요?';
export const MIX_TAGS = {
  zero: '대출 없음',
  max: '최대 대출',
  allAssets: '보유 자산을 모두 쓰는 경우',
  current: '지금 고른 대출',
  meets: '조건 만족',
} as const;
export const MIX_NOTE_DSR =
  'DSR 사용률은 규제 기준(스트레스 금리 포함)이고, 월소득 대비 상환은 실제 상환액 기준이에요.';
export const PRICE_BASIS_NOTE = '최대 매입가를 기준으로 계산했어요';

export function rowTags(r: MixRow): string[] {
  const t: string[] = [];
  if (r.isZeroLoan) t.push(MIX_TAGS.zero);
  if (r.isMaxLoan && !r.isZeroLoan) t.push(MIX_TAGS.max);
  if (r.isAllAssets) t.push(MIX_TAGS.allAssets);
  if (r.isCurrent) t.push(MIX_TAGS.current);
  if (r.meetsAll) t.push(MIX_TAGS.meets);
  return t;
}

/** 그래프 요약 문장(aria) */
export function chartSummary(v: FundingMixValue): string {
  const first = v.rows[0];
  const last = v.rows.at(-1);
  if (!first || !last) return '대출 액수별 결과가 없어요';
  const meets = v.rows.filter((r) => r.meetsAll);
  const parts = [
    `대출 합계 ${formatManShort(first.loanTotal)}부터 ${formatManShort(last.loanTotal)}까지 ${v.rows.length}개 행`,
    `월 상환액 ${formatMan(roundMonthly(first.monthlyPayment))}에서 ${formatMan(roundMonthly(last.monthlyPayment))}`,
    `필요 연 상승률 ${pct2(first.requiredGrowth)}에서 ${pct2(last.requiredGrowth)}`,
  ];
  if (v.allAssetsPoint)
    parts.push(`보유 자산을 모두 쓰는 지점 대출 ${formatManShort(v.allAssetsPoint.loanTotal)}`);
  if (meets.length)
    parts.push(
      `조건 만족 ${meets.length}개 행(대출 ${formatManShort(meets[0]!.loanTotal)}~${formatManShort(meets.at(-1)!.loanTotal)})`,
    );
  const cur = v.rows.find((r) => r.isCurrent);
  if (cur) parts.push(`지금 고른 대출 ${formatManShort(cur.loanTotal)}`);
  return parts.join(', ');
}

const W = 640;
const PAD = { l: 64, r: 64, t: 10, b: 8 };
const PANEL_H = 120;
const GAP = 26;

function MixChart({ v }: { v: FundingMixValue }) {
  const rows = v.rows;
  if (rows.length < 2) return null;
  const maxX = Math.max(1, rows.at(-1)!.loanTotal);
  const x = (a: number) => PAD.l + (a / maxX) * (W - PAD.l - PAD.r);
  const pay = rows.map((r) => r.monthlyPayment);
  const maxPay = Math.max(1, ...pay);
  const gs = rows.map((r) => r.requiredGrowth).filter((g): g is number => g !== null);
  // 선 그래프라 0에서 시작하지 않고 값 범위에 맞춘다(축 눈금에 최소·최대를 적는다)
  const gLo = gs.length ? Math.min(...gs) : 0;
  const gHi = gs.length ? Math.max(...gs) : 0.01;
  const gPad = Math.max((gHi - gLo) * 0.1, 0.0005);
  const gMin = gLo - gPad;
  const gMax = gHi + gPad;
  const top1 = PAD.t;
  const top2 = PAD.t + PANEL_H + GAP;
  const y1 = (p: number) => top1 + PANEL_H - (p / maxPay) * PANEL_H;
  const y2 = (g: number) => top2 + PANEL_H - ((g - gMin) / (gMax - gMin)) * PANEL_H;
  const H = top2 + PANEL_H + 30;
  const line1 = rows
    .map((r, i) => `${i ? 'L' : 'M'}${x(r.loanTotal)},${y1(r.monthlyPayment)}`)
    .join('');
  const gRows = rows.filter((r) => r.requiredGrowth !== null);
  const line2 = gRows
    .map((r, i) => `${i ? 'L' : 'M'}${x(r.loanTotal)},${y2(r.requiredGrowth!)}`)
    .join('');
  // 조건 만족 구간: 이웃 행과의 가운데까지 칠한다
  const bands: { x0: number; x1: number }[] = [];
  rows.forEach((r, i) => {
    if (!r.meetsAll) return;
    const prev = rows[i - 1];
    const next = rows[i + 1];
    const x0 = prev ? (x(prev.loanTotal) + x(r.loanTotal)) / 2 : x(r.loanTotal);
    const x1 = next ? (x(next.loanTotal) + x(r.loanTotal)) / 2 : x(r.loanTotal);
    const last = bands.at(-1);
    if (last && Math.abs(last.x1 - x0) < 0.01) last.x1 = x1;
    else bands.push({ x0, x1 });
  });
  const cur = rows.find((r) => r.isCurrent);
  const all = v.allAssetsPoint;
  const summary = chartSummary(v);
  return (
    <figure className="mt-4" data-testid="mix-chart">
      <ul
        className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-sub"
        data-testid="mix-legend"
        data-chart-axis="legend"
      >
        <li className="flex items-center gap-1.5">
          <svg width="22" height="10" aria-hidden="true" className="text-primary">
            <line x1="0" y1="5" x2="22" y2="5" stroke="currentColor" strokeWidth="2" />
            <circle cx="11" cy="5" r="4" fill="currentColor" stroke="#fff" strokeWidth="2" />
          </svg>
          월 상환액(첫 달, 만 원)
        </li>
        <li className="flex items-center gap-1.5">
          <svg width="22" height="10" aria-hidden="true" className="text-chart-credit">
            <line
              x1="0"
              y1="5"
              x2="22"
              y2="5"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="4 3"
            />
            <rect
              x="7"
              y="1"
              width="8"
              height="8"
              fill="currentColor"
              stroke="#fff"
              strokeWidth="2"
            />
          </svg>
          필요 연 상승률(%)
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-5 rounded-sm bg-primary-soft ring-1 ring-primary-border/30" />
          조건 만족 구간
        </li>
        <li className="flex items-center gap-1.5">
          <svg width="14" height="12" aria-hidden="true" className="text-ink">
            <line x1="7" y1="0" x2="7" y2="12" stroke="currentColor" strokeWidth="2" />
          </svg>
          지금 고른 대출
        </li>
        <li className="flex items-center gap-1.5">
          <svg width="14" height="12" aria-hidden="true" className="text-warn-text">
            <line
              x1="7"
              y1="0"
              x2="7"
              y2="12"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="3 2"
            />
          </svg>
          보유 자산을 모두 쓰는 지점
        </li>
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={summary}>
        {bands.map((b) => (
          <rect
            key={b.x0}
            x={b.x0}
            y={top1}
            width={Math.max(4, b.x1 - b.x0)}
            height={top2 + PANEL_H - top1}
            className="fill-primary-soft"
            data-testid="mix-band"
          />
        ))}
        {[top1, top2].map((tp) => (
          <g key={tp} className="text-border">
            <line
              x1={PAD.l}
              x2={W - PAD.r}
              y1={tp + PANEL_H}
              y2={tp + PANEL_H}
              stroke="currentColor"
            />
            <line
              x1={PAD.l}
              x2={W - PAD.r}
              y1={tp}
              y2={tp}
              stroke="currentColor"
              strokeDasharray="2 3"
            />
          </g>
        ))}
        {/* 위 칸: 월 상환액(왼쪽 축) */}
        <g className="fill-ink-muted text-xs" data-testid="mix-axis-pay">
          <text x={PAD.l - 6} y={top1 + 4} textAnchor="end">
            {Math.round(maxPay).toLocaleString('ko-KR')}
          </text>
          <text x={PAD.l - 6} y={top1 + PANEL_H} textAnchor="end">
            0
          </text>
          <text x={4} y={top1 + PANEL_H / 2}>
            만 원/월
          </text>
        </g>
        {/* 아래 칸: 필요 연 상승률(오른쪽 축) */}
        <g className="fill-ink-muted text-xs" data-testid="mix-axis-growth">
          <text x={W - PAD.r + 6} y={top2 + 4}>
            {pct2(gMax)}
          </text>
          <text x={W - PAD.r + 6} y={top2 + PANEL_H}>
            {pct2(gMin)}
          </text>
          <text x={W - 4} y={top2 + PANEL_H / 2} textAnchor="end">
            %/년
          </text>
        </g>
        <g className="fill-ink-muted text-xs" data-testid="mix-axis-x">
          {[0, maxX / 2, maxX].map((a) => (
            <text
              key={a}
              x={x(a)}
              y={top2 + PANEL_H + 16}
              textAnchor={a === 0 ? 'start' : a === maxX ? 'end' : 'middle'}
            >
              {formatManShort(Math.round(a / 100) * 100)}
            </text>
          ))}
          <text x={W / 2} y={H - 1} textAnchor="middle">
            대출 합계
          </text>
        </g>
        <path d={line1} fill="none" strokeWidth="2" className="stroke-primary" />
        {rows.map((r) => (
          <circle
            key={`p${r.loanTotal}`}
            cx={x(r.loanTotal)}
            cy={y1(r.monthlyPayment)}
            r="4"
            className="fill-primary stroke-white"
            strokeWidth="2"
          >
            <title>{`대출 ${formatManShort(r.loanTotal)} · 월 상환 ${formatMan(roundMonthly(r.monthlyPayment))}`}</title>
          </circle>
        ))}
        {line2 && (
          <path
            d={line2}
            fill="none"
            strokeWidth="2"
            strokeDasharray="5 4"
            className="stroke-chart-credit"
          />
        )}
        {gRows.map((r) => (
          <rect
            key={`g${r.loanTotal}`}
            x={x(r.loanTotal) - 4}
            y={y2(r.requiredGrowth!) - 4}
            width="8"
            height="8"
            className="fill-chart-credit stroke-white"
            strokeWidth="2"
          >
            <title>{`대출 ${formatManShort(r.loanTotal)} · 필요 연 상승률 ${pct2(r.requiredGrowth)}`}</title>
          </rect>
        ))}
        {all && (
          <line
            x1={x(all.loanTotal)}
            x2={x(all.loanTotal)}
            y1={top1}
            y2={top2 + PANEL_H}
            strokeWidth="2"
            strokeDasharray="4 3"
            className="stroke-warn-text"
            data-testid="mix-all-assets-line"
          />
        )}
        {cur && (
          <line
            x1={x(cur.loanTotal)}
            x2={x(cur.loanTotal)}
            y1={top1}
            y2={top2 + PANEL_H}
            strokeWidth="2"
            className="stroke-ink"
            data-testid="mix-current-line"
          />
        )}
      </svg>
      <figcaption className="sr-only" data-testid="mix-chart-summary">
        {summary}
      </figcaption>
    </figure>
  );
}

function NumInput({
  id,
  label,
  value,
  onChange,
  unit,
  max,
  ariaLabel,
}: {
  id: string;
  label: string;
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  unit: string;
  max: number;
  /** 보이는 이름표가 비어 있을 때 화면 읽기 프로그램용 이름(P20 C-3) */
  ariaLabel?: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <label htmlFor={id} className="text-sm text-ink-sub">
        {label}
        {!label && ariaLabel && <span className="sr-only">{ariaLabel}</span>}
      </label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        value={value === null || value === undefined ? '' : String(value)}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d]/g, '');
          if (t === '') return onChange(null);
          const n = Number(t);
          if (n <= max) onChange(n);
        }}
        className={`h-9 w-20 rounded-control border border-border px-2 text-right text-sm ${focusRing}`}
      />
      <span className="text-sm text-ink-sub">{unit}</span>
    </span>
  );
}

/** P16 A-1 조건을 넣었는데 모두 만족하는 행이 없을 때 조건별 한 줄(숫자와 사실만) */
export function nearestLines(v: FundingMixValue, maxPay: number | null | undefined): string[] {
  const n = v.nearest;
  if (!n) return [];
  const out: string[] = [];
  const loanOf = (i: number) => formatManShort(v.rows[i]?.loanTotal ?? 0);
  if (n.payment && maxPay !== null && maxPay !== undefined) {
    const head = `월 상환 ${formatMan(maxPay)} 조건`;
    out.push(
      n.payment.met === 'all'
        ? `${head}: 모든 행이 만족해요`
        : n.payment.met === 'some'
          ? `${head}: 대출 ${loanOf(n.payment.rowIndex)} 이하 행이 만족해요`
          : `${head}: 가장 가까운 행(대출 ${loanOf(n.payment.rowIndex)})도 ${formatMan(Math.ceil(n.payment.gap))} 넘어요`,
    );
  }
  if (n.buffer && v.buffer !== null) {
    const head = `비상금 ${formatMan(v.buffer)} 조건`;
    out.push(
      n.buffer.met === 'all'
        ? `${head}: 모든 행이 만족해요`
        : n.buffer.met === 'some'
          ? `${head}: 대출 ${loanOf(n.buffer.rowIndex)} 이상 행이 만족해요`
          : `${head}: 가장 가까운 행(대출 ${loanOf(n.buffer.rowIndex)})도 ${formatMan(Math.ceil(n.buffer.gap))} 모자라요`,
    );
  }
  return out;
}

function NearestNote({ v, maxPay }: { v: FundingMixValue; maxPay: number | null | undefined }) {
  const lines = nearestLines(v, maxPay);
  if (!lines.length) return null;
  return (
    <div
      className="mt-4 rounded-control bg-surface px-4 py-3 text-sm text-ink"
      data-testid="mix-nearest"
    >
      <p className="font-medium">넣은 조건을 모두 만족하는 행이 없어요</p>
      <ul className="mt-1 space-y-0.5 text-ink-sub">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </div>
  );
}

function MixTable({
  v,
  onChoose,
  gLabel,
}: {
  v: FundingMixValue;
  onChoose: (r: MixRow) => void;
  /** P16 g 열 머리 아래 비교 기준 이름 */
  gLabel: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    const row = el?.querySelector<HTMLElement>('tr[data-current="true"]');
    if (el && row) el.scrollTop = Math.max(0, row.offsetTop - el.clientHeight / 2);
    // 처음 그릴 때만
  }, []);
  const heads = [
    '',
    '대출 합계(담보/신용)',
    '자기자본',
    ASSETS_LEFT_HEAD,
    '월 상환액',
    'DSR 사용률/한도',
    '월소득 대비 상환',
    '보유기간 이자',
    '기간 말 잔액',
    '필요 연 상승률',
    '표시',
  ];
  return (
    <div
      ref={box}
      className="mt-4 max-h-[440px] overflow-auto rounded-control border border-border"
      data-testid="mix-table-box"
    >
      <table className="w-full whitespace-nowrap text-right text-sm" data-testid="mix-table">
        <caption className="sr-only">
          대출 액수별 자금 구성(만 원). 행을 고르면 다음 화면 계산에 써요
        </caption>
        <thead className="sticky top-0 z-10 bg-surface text-xs text-ink-muted">
          <tr>
            {heads.map((h, i) => (
              <th
                key={h || i}
                scope="col"
                className={`px-2 py-2 font-normal ${i <= 1 ? 'text-left' : ''} ${i === 10 ? 'text-left' : ''}`}
              >
                {h ? <TermText text={h} /> : <span className="sr-only">고르기</span>}
                {i === 9 && (
                  <span className="block text-xs" data-testid="mix-g-basis">
                    {gLabel}
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {v.rows.map((r) => {
            const id = `mix-row-${r.loanTotal}`;
            const tags = rowTags(r);
            return (
              <tr
                key={r.loanTotal}
                data-testid="mix-row"
                data-loan={r.loanTotal}
                data-current={r.isCurrent || undefined}
                onClick={() => onChoose(r)}
                className={`cursor-pointer border-t border-border ${r.isCurrent ? 'bg-primary-soft font-semibold' : r.isAllAssets ? 'bg-warn-bg/50' : 'hover:bg-surface'}`}
              >
                <td className="px-2 py-2 text-left">
                  <input
                    id={id}
                    type="radio"
                    name="funding-mix-row"
                    checked={r.isCurrent}
                    onChange={() => onChoose(r)}
                    aria-label={`대출 ${formatMan(r.loanTotal)} 고르기`}
                    className={focusRing}
                  />
                </td>
                <td className="px-2 py-2 text-left">
                  <label htmlFor={id} className="cursor-pointer">
                    <span className="block text-ink">{formatMan(r.loanTotal)}</span>
                    <span className="block text-xs font-normal text-ink-muted">
                      {formatManShort(r.mortgage)} / {formatManShort(r.credit)}
                    </span>
                  </label>
                </td>
                <td className="px-2 py-2">{formatMan(r.equity)}</td>
                <td className="px-2 py-2" data-testid="mix-cash">
                  {r.shortfall > 0 ? (
                    <span className="text-warn-text">{formatMan(r.shortfall)} 부족</span>
                  ) : (
                    formatMan(r.cashLeft)
                  )}
                </td>
                <td className="px-2 py-2">
                  {formatMan(roundMonthly(r.monthlyPayment))}
                  {r.monthlyPaymentAvg !== null && (
                    <span className="block text-xs font-normal text-ink-muted">
                      평균 {formatMan(roundMonthly(r.monthlyPaymentAvg))}
                    </span>
                  )}
                </td>
                <td className="px-2 py-2">
                  {pct1(r.dsrRatio)} / {pct1(r.dsrCap)}
                </td>
                <td className="px-2 py-2">{pct1(r.paymentToIncome)}</td>
                <td className="px-2 py-2">{formatMan(r.interestOverHolding)}</td>
                <td className="px-2 py-2">{formatMan(r.balanceAtEnd)}</td>
                <td className="px-2 py-2" title={r.growthNull?.message}>
                  {pct2(r.requiredGrowth)}
                </td>
                <td className="px-2 py-2 text-left">
                  <span className="flex flex-wrap gap-1">
                    {tags.map((t) => (
                      <span
                        key={t}
                        data-testid="mix-tag"
                        className={`rounded px-1.5 py-0.5 text-xs font-normal ring-1 ${t === MIX_TAGS.meets ? 'bg-primary-soft text-primary-ink ring-primary-border/40' : 'bg-white text-ink-sub ring-border'}`}
                      >
                        {t}
                      </span>
                    ))}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ChosenStaleBanner({ testId = 'chosen-stale' }: { testId?: string }) {
  return (
    <p
      className="rounded-control bg-warn-bg px-4 py-3 text-sm text-warn-text"
      data-testid={testId}
      role="status"
    >
      {CHOSEN_STALE_TEXT}.{' '}
      <Link to={`${getScreen('S09').path}#funding-mix`} className="font-medium underline">
        S09에서 다시 고르기
      </Link>
    </p>
  );
}

/** P15 B-4 S10·S11 맨 위: 고른 자금 구성(+바꾸기) / 조건이 바뀐 배너 / 지금 방식 문구 */
export function ChosenFundingLine({ mix }: { mix: FundingMixModel | null }) {
  const link = (
    <Link
      to={`${getScreen('S09').path}#funding-mix`}
      className="ml-1 font-medium text-primary-ink underline"
      data-testid="chosen-change"
    >
      바꾸기
    </Link>
  );
  if (mix?.status === 'ready' && mix.chosen.status === 'valid')
    return (
      <p
        className="rounded-control bg-primary-soft px-4 py-3 text-sm text-ink"
        data-testid="chosen-line"
      >
        {chosenLine(mix.chosen.funding, mix.chosen.row.equity)}
        {link}
      </p>
    );
  if (mix?.status === 'ready' && mix.chosen.status === 'stale')
    return (
      <div className="space-y-2">
        <ChosenStaleBanner />
        <p className="text-xs text-ink-muted" data-testid="chosen-none">
          {CHOSEN_NONE_TEXT}
        </p>
      </div>
    );
  if (!mix || (mix.status === 'ready' && mix.noLoans)) return null;
  return (
    <p
      className="rounded-control bg-surface px-4 py-3 text-xs text-ink-muted"
      data-testid="chosen-none"
    >
      {CHOSEN_NONE_TEXT}
      {link}
    </p>
  );
}

export default function FundingMixSection({
  mix,
  rules,
}: {
  mix: FundingMixModel | null;
  rules: readonly Rule[];
}) {
  const set = useAnalysisStore((s) => s.setSection);
  const stored = useAnalysisStore((s) => s.funding.mix);
  const inputs = stored ?? EMPTY_MIX;
  const holdYears = useAnalysisStore((s) => s.opportunity.holdYears);
  const navigate = useNavigate();
  const [open, setOpen] = useState(!inputs.collapsed);
  if (!mix) return null;
  const patchMix = (p: Partial<typeof inputs>) => set('funding', { mix: { ...inputs, ...p } });

  let body: JSX.Element;
  if (mix.status === 'missing') {
    body = (
      <p className="text-sm text-ink-muted">{mix.missing.join(', ')}을(를) 넣으면 계산해요.</p>
    );
  } else if (mix.status === 'pending') {
    body = (
      <PendingNote
        labels={pendingLabels({ rule_key: mix.ruleKeys[0]!, also: mix.ruleKeys.slice(1) }, rules)}
      />
    );
  } else {
    const v = mix.result.value;
    const choose = (r: MixRow) =>
      set('funding', {
        chosen: {
          mortgage: r.mortgage,
          credit: r.credit,
          priceBasis: mix.priceBasis,
          price: mix.price,
          chosenAt: new Date().toISOString(),
        },
      });
    const opp = mix.opportunity;
    const hasChosen = mix.chosen.status !== 'none';
    body = (
      <>
        {mix.chosen.status === 'stale' && <ChosenStaleBanner testId="mix-stale" />}
        {mix.noLoans && (
          <p className="mt-2 text-sm text-ink-sub" data-testid="mix-no-loans">
            대출 없이 진행을 골라 대출 0원 한 줄만 보여요. 대출 액수별로 보려면 투자 가능 재산
            화면에서 대출을 함께 보기로 바꿔요.
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3">
          <div className="min-w-[240px]">
            <MoneyInput
              id="mix-price"
              label="검토 가격(이 가격의 집을 산다면)"
              value={inputs.priceMan ?? null}
              onChange={(n) => patchMix({ priceMan: n })}
              optional
              hint={inputs.priceMan ? undefined : `지금 ${formatMan(mix.price)} 기준`}
            />
          </div>
          <span
            className="mb-2 rounded border border-border px-2 py-0.5 text-xs text-ink-sub"
            data-testid="mix-price-basis"
            data-basis={mix.priceBasis}
          >
            {BASIS_TEXT[mix.priceBasis]}
          </span>
          <NumInput
            id="mix-years"
            label="보유기간"
            value={holdYears ?? mix.years}
            onChange={(n) => set('opportunity', { holdYears: n !== null && n >= 1 ? n : null })}
            unit="년(S10과 같은 값)"
            max={30}
          />
        </div>
        {mix.priceBasis === 's09_max' && (
          <p className="mt-2 text-xs text-ink-muted" data-testid="mix-basis-note">
            {PRICE_BASIS_NOTE}
          </p>
        )}
        <fieldset className="mt-4 rounded-control bg-surface px-4 py-3">
          <legend className="px-1 text-xs text-ink-muted">
            조건(선택) — 넣은 조건을 만족하는 행에 “조건 만족”을 붙여요
          </legend>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <NumInput
              id="mix-max-pay"
              label="월 상환은"
              value={inputs.maxMonthlyPayment}
              onChange={(n) => patchMix({ maxMonthlyPayment: n })}
              unit="만 원까지"
              max={100_000}
            />
            <NumInput
              id="mix-living"
              label="비상금: 월 생활비"
              value={inputs.livingCostMonthly}
              onChange={(n) => patchMix({ livingCostMonthly: n })}
              unit="만 원 ×"
              max={100_000}
            />
            <NumInput
              id="mix-months"
              label=""
              ariaLabel="비상금 개월 수"
              value={inputs.bufferMonths}
              onChange={(n) => patchMix({ bufferMonths: n })}
              unit="개월"
              max={120}
            />
          </div>
        </fieldset>
        <MixChart v={v} />
        <NearestNote v={v} maxPay={inputs.maxMonthlyPayment} />
        <MixTable
          key={`${mix.price}-${v.step}`}
          v={v}
          onChoose={choose}
          gLabel={opp?.benchmarkName ?? '예금 기준'}
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {mix.chosen.status === 'valid' && (
            <button
              type="button"
              onClick={() => navigate(getScreen('S10').path)}
              className="rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white"
              data-testid="mix-to-s10"
            >
              이 대출로 기회비용 보기
            </button>
          )}
          {hasChosen && (
            <button
              type="button"
              onClick={() => set('funding', { chosen: null })}
              className="text-sm text-ink-sub underline"
              data-testid="mix-clear"
            >
              고른 것 지우기
            </button>
          )}
          {!hasChosen && (
            <span className="text-xs text-ink-muted">
              행을 누르면 그 대출로 다음 화면을 계산해요(고르지 않아도 넘어갈 수 있어요).
            </span>
          )}
        </div>
        <div className="mt-4 space-y-1 text-xs text-ink-muted" data-testid="mix-notes">
          <p>{MIX_NOTE_DSR}</p>
          <p data-testid="mix-assets-left-note">
            {ASSETS_LEFT_HEAD}: {ASSETS_LEFT_NOTE}
          </p>
          {opp?.benchmark?.kind === 'index' ? (
            <p data-testid="mix-growth-note">
              필요 연 상승률은 같은 돈으로 {INDEX_LABEL[opp.benchmark.series]} 지수를 사서 과거{' '}
              {opp.benchmark.years}년 연평균({signedPct(opp.benchmark.rate)})으로 계속 오른다고 했을
              때의 보유기간 말 금액과 같아지는 연 집값 상승률이에요. 보유기간 {mix.years}년 기준.{' '}
              {INDEX_NOTES.past} {INDEX_NOTES.priceIndex}
            </p>
          ) : (
            <p data-testid="mix-growth-note">
              필요 연 상승률은 같은 돈을 세후 예금에 넣었을 때의 보유기간 말 금액과 같아지는 연 집값
              상승률이에요. 보유기간 {mix.years}년, 예금 금리{' '}
              {opp
                ? `${opp.depositRateLabel} ${(opp.depositRatePre * 100).toFixed(2)}%(세전)`
                : '없음'}{' '}
              기준.
            </p>
          )}
          <p>
            간격 {formatManShort(v.step)}
            {v.step !== v.requestedStep
              ? `(행이 많아 ${formatManShort(v.requestedStep)}에서 늘림)`
              : ''}{' '}
            · 주택담보대출을 한도까지 먼저, 남는 액수를 신용대출로 나눠요 ·{' '}
            {mix.result.trace.formula}
            {/* P20 A-2 표의 DSR 사용률·필요 연 상승률에 쓰인 규칙 */}
            <RuleMark rules={mix.result.trace.rules} testId="mix-rule-mark" />
          </p>
          {v.excluded.length > 0 && (
            <ul data-testid="mix-excluded">
              {v.excluded.map((e) => (
                <li key={e.key}>
                  반영 안 됨: <TermText text={e.label} /> — <TermText text={e.reason} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <WarningsList warnings={mix.result.trace.warnings} testId="mix-warnings" />
      </>
    );
  }

  return (
    <section
      id="funding-mix"
      className="mt-6 rounded-card border border-border bg-white px-6 py-5"
      data-testid="funding-mix"
    >
      <details
        open={open}
        onToggle={(e) => {
          const o = (e.currentTarget as HTMLDetailsElement).open;
          setOpen(o);
          if (o === !!inputs.collapsed) patchMix({ collapsed: !o });
        }}
      >
        <summary className="cursor-pointer text-base font-semibold text-ink">
          {MIX_TITLE}
          <span className="ml-2 text-sm font-normal text-ink-muted">
            대출 액수별로 나란히 보여 줘요. 하나를 고르지 않아요
          </span>
        </summary>
        <div className="mt-2">
          <MoneyTermsNote testId="money-terms-s09" />
        </div>
        {body}
      </details>
    </section>
  );
}
