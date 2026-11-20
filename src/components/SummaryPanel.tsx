import { lazy, Suspense, type ReactNode } from 'react';
import NumMark from './NumMark';
import RuleMark from './RuleMark';
import { Link } from 'react-router-dom';
import { getScreen, nextButtonLabel, type ScreenDef, type ScreenId } from '../screens';
import { entryBlock, isNextBlocked, nextScreen, prevScreen } from '../engine/flow';
import { computeOpportunity, fundingReady } from '../lib/opportunityModel';
import { computeFundingMix, validChosenFunding } from '../lib/fundingMixModel';
import { hasAnyInput, useFlowState, useSections } from '../store/analysis';
import { EXAMPLE_SECTIONS } from '../store/example';
import { missingForScreen } from '../store/validation';
import { useFundingView, type LoanProductKind } from '../lib/useFundingModel';
import { summaryItems, type SummaryIcon } from '../lib/summary';
import { preferenceLabel } from '../config/preferences';
import { normalizeEduPrefs, prefChipText } from '../config/education';
import { formatMan } from '../lib/money';
import Disclaimer from './Disclaimer';
import { ASSETS_TOTAL_LABEL, s11SummaryNote } from '../config/glossary';
import { usePrefetchScreen } from './usePrefetchScreen';
import ProgressChecklist from './ProgressChecklist';
import TermText, { TermNode } from './TermText';

/** P31 C-1 요약 패널의 작은 조건 칩 목록(S12·S14는 화면 위 칩 바, S13은 지도 위) */
const ConditionChipList = lazy(() =>
  import('./conditions/ConditionChipBar').then((m) => ({ default: m.ConditionChipList })),
);
const CHIP_LIST_HIDDEN: readonly ScreenId[] = ['S12', 'S13', 'S14'];
import {
  IconApartment,
  IconArrowRight,
  IconBank,
  IconBriefcase,
  IconCalc,
  IconCalendar,
  IconCash,
  IconHome,
  IconInfo,
  IconKey,
  IconLayers,
  IconMapPin,
  IconPercent,
  IconShield,
  IconSliders,
  IconTrendUp,
  IconWallet,
} from './Icons';

const primaryBtn =
  'flex h-12 flex-1 items-center justify-center gap-2 rounded-control bg-primary-gradient px-4 text-sm font-medium text-white shadow-sm hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border focus-visible:ring-offset-2';
/** 대출 여부 선택 전 S02의 "다음" 툴팁 */
export const NEXT_BLOCKED_HINT = '대출을 함께 볼지 먼저 골라 주세요';
/** S09 계산 전 S10으로 가는 "다음" 툴팁 */
export const FUNDING_FIRST_HINT = '매입가와 대출이 정해져야 기회비용을 계산해요';
/** P18 화면별 완료 조건 안내(즐겨찾기·담은 사무소·통화 준비) */
const FLOW_BLOCK_HINT: Partial<Record<ScreenId, string>> = {
  S13: '단지를 하나 이상 별표해 주세요',
  S14: '단지를 하나 이상 별표해 주세요',
  S15: '연락할 곳을 하나 이상 담아 주세요',
  S16: '담은 중개사무소를 하나 골라 통화 준비를 열어 주세요',
};
/** 아직 없는 화면(S12) */
export const NOT_READY_HINT = '준비 중이에요';

const secondaryBtn =
  'flex h-12 items-center justify-center rounded-control border border-border bg-white px-5 text-sm text-ink hover:bg-surface';

const ICONS: Record<SummaryIcon, ReactNode> = {
  key: <IconKey width={17} height={17} />,
  building: <IconApartment width={17} height={17} />,
  size: <IconSliders width={17} height={17} />,
  pin: <IconMapPin width={17} height={17} />,
  wallet: <IconWallet width={17} height={17} />,
  bank: <IconBank width={17} height={17} />,
  layers: <IconLayers width={17} height={17} />,
  cash: <IconCash width={17} height={17} />,
  shield: <IconShield width={17} height={17} />,
  percent: <IconPercent width={17} height={17} />,
  home: <IconHome width={17} height={17} />,
  info: <IconInfo width={17} height={17} />,
  trend: <IconTrendUp width={17} height={17} />,
  briefcase: <IconBriefcase width={17} height={17} />,
  calendar: <IconCalendar width={17} height={17} />,
};

const NOTES: Partial<Record<ScreenId, string>> = {
  S01: '다음 단계부터 금액과 대출 조건으로 계산해요. 계산식과 가정은 화면에 그대로 보여 줘요.',
  S02: '대출 한도는 입력한 소득과 기존 대출로 계산해요. 실제 한도는 금융회사 심사에 따라 달라요.',
  S03: '규제 비율은 확인일 기준이에요. 규제가 바뀌면 출처와 함께 다시 계산해요.',
  S05: '신용대출 한도는 금융회사 심사로 정해져요. 다음 화면의 금리는 공시 범위예요.',
  S06: '규제 비율과 한도는 확인일 기준이에요. 규제지역 목록이 바뀌면 고시와 함께 다시 계산해요.',
  S07: '상품 정보는 금융감독원 금융상품통합비교공시 값이에요. 공시월과 출처를 함께 보여 줘요.',
  S08: '상품 정보는 금융감독원 금융상품통합비교공시 값이에요. 규제 비율은 확인일 기준이며 바뀌면 다시 계산해요.',
  S09: '부족한 금액은 숨기지 않고 보여 줘요. 계산식과 가정은 화면에 그대로 보여 줘요.',
  S10: '세후 예금 금리와 S09의 매입가·대출로 비교해요. 확인되지 않은 세금·비용은 넣지 않아요.',
};

/** 화면별로 받을 상품 파일 */
const PRODUCT_KINDS_BY_SCREEN: Partial<Record<ScreenId, LoanProductKind[]>> = {
  S07: ['credit'],
  S08: ['mortgage'],
  S09: ['mortgage', 'credit'],
  S10: ['mortgage', 'credit'],
  S11: ['mortgage', 'credit'],
};

function Chips({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="mt-4">
      <p className="mb-2 text-xs text-ink-muted">
        {title} {items.length}
      </p>
      {items.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {items.map((x) => (
            <span key={x} className="rounded bg-primary-soft px-2 py-1 text-xs text-primary-ink">
              {x}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-ink-muted">없음</p>
      )}
    </div>
  );
}

export default function SummaryPanel({ screen }: { screen: ScreenDef }) {
  const baseFlow = useFlowState();
  const live = useSections();
  const showExample = !hasAnyInput(live);
  const shown = showExample ? EXAMPLE_SECTIONS : live;
  const view = useFundingView({
    sections: shown,
    productKinds: PRODUCT_KINDS_BY_SCREEN[screen.id] ?? [],
  });
  // S10·S11은 S09 계산(매입가·대출)이 끝나야 들어간다. 예시 값은 판단에 쓰지 않는다
  const flow = {
    ...baseFlow,
    fundingReady: !showExample && fundingReady(live, view.model, view.rates),
  };
  const opp =
    (screen.id === 'S10' || screen.id === 'S11') && view.model && view.rules
      ? (() => {
          const ctx = {
            rules: view.rules,
            asOf: view.asOf,
            rates: view.rates,
            indices: view.indices,
          };
          // P15 B-4: S09 자금 구성 도우미에서 고른 대출이 있으면 화면과 같은 대출로
          const chosen = validChosenFunding(computeFundingMix(shown, view.model, ctx));
          return computeOpportunity(shown, view.model, ctx, chosen);
        })()
      : null;
  const items = summaryItems(screen.id, shown, view.model, opp);

  const prevId = prevScreen(flow, screen.id);
  const nextId = nextScreen(flow, screen.id);
  const prev = prevId ? getScreen(prevId) : undefined;
  const next = nextId ? getScreen(nextId) : undefined;
  const flowBlocked = isNextBlocked(flow, screen.id);
  const missing = missingForScreen(screen.id, live);
  const entry = next ? entryBlock(flow, next.id) : null;
  const blockedHint = flowBlocked
    ? (FLOW_BLOCK_HINT[screen.id] ?? NEXT_BLOCKED_HINT)
    : missing.length
      ? `빠진 항목: ${missing.join(', ')}`
      : entry === 'funding_incomplete'
        ? FUNDING_FIRST_HINT
        : entry === 'not_ready'
          ? NOT_READY_HINT
          : null;
  // P18 A: 다음 버튼이 보이거나 마우스를 올리면 다음 화면 묶음을 미리 받는다
  const { attach: prefetchRef, onMouseEnter: prefetchHover, onFocus: prefetchFocus } = usePrefetchScreen<HTMLAnchorElement>(blockedHint ? undefined : nextId);

  const note =
    screen.id === 'S04'
      ? `조달 가능 금액 = ${ASSETS_TOTAL_LABEL} ${formatMan(view.model?.equityMan ?? 0)} + 대출 0원`
      : screen.id === 'S11'
        ? s11SummaryNote(opp?.ready ? opp.price.loans.reduce((a, l) => a + l.principalMan, 0) : 0)
        : (NOTES[screen.id] ?? '계산식과 가정, 출처는 화면에 그대로 보여 줘요.');

  return (
    <aside
      className="flex w-full shrink-0 flex-col border-t border-border bg-white px-6 py-8 lg:h-full lg:overflow-y-auto lg:border-l lg:border-t-0"
      aria-label={screen.summaryTitle}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-ink">{screen.summaryTitle}</h2>
        {showExample && (
          <span
            className="rounded bg-warn-bg px-2 py-0.5 text-xs font-medium text-warn-text"
            data-testid="example-badge"
          >
            예시 값
          </span>
        )}
      </div>

      <dl
        className="mt-5 space-y-3 border-b border-border pb-6 @[560px]:grid @[560px]:grid-cols-2 @[560px]:gap-x-6 @[560px]:gap-y-3 @[560px]:space-y-0"
        aria-label="요약 항목"
        data-testid="summary-items"
      >
        {items.map((it) => (
          <div key={it.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" data-key={it.key} data-testid={`summary-item-${it.key}`}>
            <dt className="flex w-32 shrink-0 items-center gap-2 text-ink-muted">
              {ICONS[it.icon]}
              <span>
                <TermText text={it.label} inline />
              </span>
            </dt>
            <dd
              className={`flex min-w-0 max-w-full flex-wrap items-center font-medium ${
                it.value === '입력 전'
                  ? 'text-ink-muted'
                  : it.tone === 'primary'
                    ? 'text-primary-ink'
                    : 'text-ink'
              }`}
              title={it.value}
            >
              {/* P20 C-4 값만 줄이고(…), 확인 전 배지는 줄이지 않는다(1280px에서 배지가 잘리던 문제). P28: 패널이 좁거나 글자가 크면 줄을 바꾼다 */}
              <span className="min-w-0 truncate">
                <TermText text={it.value} />
              </span>
              <span className="shrink-0">
                <RuleMark rules={it.rules} />
              </span>
              {it.num && <NumMark kind={it.num.kind} k={it.num.k} lo={it.num.lo} />}
            </dd>
          </div>
        ))}
      </dl>

      {!CHIP_LIST_HIDDEN.includes(screen.id) && (
        <div className="border-b border-border py-4" data-testid="summary-condition-chips">
          <Suspense fallback={null}>
            <ConditionChipList />
          </Suspense>
        </div>
      )}

      {screen.id === 'S01' && (
        <div className="border-b border-border pb-6">
          <Chips
            title="선호 조건"
            items={[
              ...(shown.conditions.preferences ?? []).map(preferenceLabel),
              ...normalizeEduPrefs(shown.preferences?.education ?? []).map(prefChipText),
            ]}
          />
        </div>
      )}

      <ProgressChecklist
        current={screen.id}
        sections={live}
        title={screen.id === 'S01' ? '앞으로 할 일' : '진행 상황'}
      />

      <div className="mt-auto pt-8">
        <div className="flex gap-2 rounded-card border border-border bg-surface px-4 py-3 text-xs leading-5 text-ink-sub">
          <IconCalc width={16} height={16} className="mt-0.5 shrink-0 text-primary" />
          <p>
            <TermNode>{note}</TermNode>
          </p>
        </div>

        <div className="mt-6 flex gap-2">
          {prev && (
            <Link to={prev.path} className={secondaryBtn}>
              이전
            </Link>
          )}
          {blockedHint ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              title={blockedHint}
              aria-label={`다음 · ${blockedHint}`}
              className={`${primaryBtn} cursor-not-allowed opacity-40 hover:opacity-40`}
              data-testid="next-link"
            >
              {next ? nextButtonLabel(next) : '다음'}
              <IconArrowRight width={16} height={16} />
            </button>
          ) : next ? (
            <Link to={next.path} className={primaryBtn} data-testid="next-link" ref={prefetchRef} onMouseEnter={prefetchHover} onFocus={prefetchFocus}>
              {nextButtonLabel(next)}
              <IconArrowRight width={16} height={16} />
            </Link>
          ) : null}
        </div>
        {blockedHint && (
          <p className="mt-2 text-xs text-ink-muted" data-testid="next-hint">
            {blockedHint}
          </p>
        )}

        <Disclaimer className="mt-4" />
      </div>
    </aside>
  );
}
