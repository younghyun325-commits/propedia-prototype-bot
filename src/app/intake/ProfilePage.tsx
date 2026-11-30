/**
 * A02-2 `/profile` 조건 프로필. 칸마다 값 · 출처 배지 4종(직접 입력 / AI 기억 / 추론 / 기본값 — 출처 5종을 docs/pivot/PROFILE_MAP.md 2절대로) · 확인 여부 · [확인] [수정].
 * 추론 값에는 근거 한 줄. 최대 매입가 구간(lib/intakeMaxPrice deriveMaxPriceBand — 엔진 계산 그대로, '확인 전'), 꼭 필요한 조건(기존 조건 칩),
 * 이전 조건으로 되돌리기(최근 5개). 확인 안 된 값은 리스트에서 거르는 데 쓰지 않는다(confirmedProfile, A04).
 * 같은 칸(활용·매물 유형·전용면적·꼭 필요한 조건)은 `/pro` 조건 프로필에서 바꾼 값도 보인다(lib/intakeStore useIntakeView).
 * 규칙 파일은 같은 출처 /data/rules.json·rates.json만 받는다(최대 매입가 계산 — 기존 로더).
 */
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ChipGroup from '../../components/form/ChipGroup';
import RuleMark from '../../components/RuleMark';
import { useRules } from '../../data/loadRules';
import { useRates } from '../../data/loadRates';
import { useAnalysisStore, useSections } from '../../store/analysis';
import { deriveMaxPriceBand, type MaxPriceEdge } from '../../lib/intakeMaxPrice';
import { currentConditionLink } from '../../lib/shareLink';
import { MUST_CHOICES, confirmIntake, nowIso, revertIntakeTo, saveIntake, useIntakeView } from '../../lib/intakeStore';
import {
  BANDS,
  COMMUTE_HUBS,
  COMMUTE_MINUTES,
  INFERRED_ONLY_KEYS,
  INTAKE_KEYS,
  MOVE_IN_CHOICES,
  areaOfBands,
  bandLabel,
  bandsOfArea,
  moveInFromChoice,
  setIntakeField,
  type Commute,
  type Household,
  type IntakeField,
  type IntakeKey,
  type IntakeValues,
} from '../../domain/intakeProfile';
import {
  ASSET_TEXT,
  FIELD_LABEL,
  HOMES_TEXT,
  HOUSEHOLD_TEXT,
  MONEY_NOTE,
  MOVE_IN_TEXT,
  PROFILE_COPY as C,
  QUESTIONS_COPY as Q,
  SOURCE_BADGE4,
  USE_TEXT,
  isMoneyKey,
  timingSecOf,
  valueText,
} from './intakeCopy';
import { APP_PATHS, PAGE_TITLES } from '../copy';

const AREA_BAND_TEXT: Record<string, string> = { '10': '49.5㎡ 미만', '20': '49.5~82.5㎡', '30': '82.5~115.5㎡', '40': '115.5㎡ 이상' };
const eokText = (man: number) => `${Math.floor(man / 1000) / 10}억`;

/** 칸 하나 고치기(내가 고름) */
function setUser<K extends IntakeKey>(k: K, value: IntakeValues[K] | null) {
  saveIntake((p) => setIntakeField(p, k, value, 'user', { at: nowIso() }));
}

function Editor({ k, f, onDone }: { k: IntakeKey; f: IntakeField | undefined; onDone: () => void }) {
  const v = f?.value as never;
  const pick = <K extends IntakeKey>(key: K, x: IntakeValues[K] | null) => {
    setUser(key, x);
    onDone();
  };
  const band = (g: 'cash' | 'income' | 'sell') => (
    <>
      <ChipGroup mode="single" label={FIELD_LABEL[k]} columns={3} testId={`edit-${k}`} options={BANDS[g].map((b) => ({ value: b.id, label: bandLabel(b) }))} value={v} onChange={(x) => pick(k, x as never)} />
      <p className="text-xs text-ink-muted">{MONEY_NOTE}</p>
    </>
  );
  switch (k) {
    case 'use':
      return <ChipGroup mode="single" label={FIELD_LABEL.use} columns={2} testId="edit-use" options={(['live', 'later', 'rent'] as const).map((x) => ({ value: x, label: USE_TEXT[x] }))} value={v} onChange={(x) => pick('use', x)} />;
    case 'cash_band':
      return band('cash');
    case 'income_band':
      return band('income');
    case 'sell_band':
      return band('sell');
    case 'loan':
      return (
        <ChipGroup
          mode="single"
          label={FIELD_LABEL.loan}
          columns={2}
          testId="edit-loan"
          options={[
            { value: 'yes', label: Q.yes },
            { value: 'no', label: Q.no },
          ]}
          value={f ? (f.value ? 'yes' : 'no') : undefined}
          onChange={(x) => pick('loan', x === 'yes')}
        />
      );
    case 'homes':
      return <ChipGroup mode="single" label={FIELD_LABEL.homes} columns={2} testId="edit-homes" options={(['none', 'one_sell', 'one_keep', 'two_plus'] as const).map((x) => ({ value: x, label: HOMES_TEXT[x] }))} value={v} onChange={(x) => pick('homes', x)} />;
    case 'commute': {
      const c = f?.value as Commute | undefined;
      const hub = c && 'hubId' in c ? c.hubId : undefined;
      return (
        <div className="space-y-3">
          <ChipGroup
            mode="single"
            label={Q.q5}
            columns={3}
            testId="edit-commute-hub"
            options={[...COMMUTE_HUBS.map((h) => ({ value: h.id, label: h.name })), { value: 'any', label: Q.q5Any }]}
            value={c ? ('any' in c ? 'any' : c.hubId) : undefined}
            onChange={(x) => (x === 'any' ? pick('commute', { any: true }) : setUser('commute', { hubId: x, minutes: c && 'minutes' in c ? c.minutes : 40 }))}
          />
          {hub && (
            <ChipGroup
              mode="single"
              label={Q.q5Minutes}
              columns={5}
              testId="edit-commute-minutes"
              options={COMMUTE_MINUTES.map((m) => ({ value: String(m), label: Q.minutes(m) }))}
              value={c && 'minutes' in c ? String(c.minutes) : undefined}
              onChange={(x) => pick('commute', { hubId: hub, minutes: Number(x) })}
            />
          )}
        </div>
      );
    }
    case 'household': {
      const h = f?.value as Household | undefined;
      return (
        <div className="space-y-3">
          <ChipGroup
            mode="single"
            label={FIELD_LABEL.household}
            columns={2}
            testId="edit-household"
            options={(['single', 'couple', 'couple_kids', 'other'] as const).map((x) => ({ value: x, label: HOUSEHOLD_TEXT[x] }))}
            value={h?.kind}
            onChange={(x) => (x === 'couple_kids' ? setUser('household', { kind: x, kids: h?.kids ?? 1 }) : pick('household', { kind: x }))}
          />
          {h?.kind === 'couple_kids' && (
            <ChipGroup mode="single" label={Q.q6Kids} columns={3} testId="edit-kids" options={[1, 2, 3].map((n) => ({ value: String(n), label: Q.kids(n) }))} value={String(h.kids ?? 1)} onChange={(x) => pick('household', { ...h, kids: Number(x) })} />
          )}
        </div>
      );
    }
    case 'move_in_by':
      return (
        <ChipGroup
          mode="single"
          label={FIELD_LABEL.move_in_by}
          columns={2}
          testId="edit-move_in_by"
          options={MOVE_IN_CHOICES.map((c) => ({ value: c, label: MOVE_IN_TEXT[c] }))}
          value={undefined}
          onChange={(x) => pick('move_in_by', moveInFromChoice(x, nowIso().slice(0, 10)))}
        />
      );
    case 'property_types':
      return (
        <ChipGroup
          mode="multi"
          label={FIELD_LABEL.property_types}
          columns={2}
          testId="edit-property_types"
          options={(['apartment', 'officetel'] as const).map((x) => ({ value: x, label: ASSET_TEXT[x]! }))}
          value={(f?.value as ('apartment' | 'officetel')[] | undefined) ?? []}
          onChange={(x) => setUser('property_types', x.length ? x : null)}
        />
      );
    case 'area_m2':
      return (
        <ChipGroup
          mode="multi"
          label={FIELD_LABEL.area_m2}
          columns={2}
          testId="edit-area_m2"
          options={['10', '20', '30', '40'].map((b) => ({ value: b, label: AREA_BAND_TEXT[b]! }))}
          value={f ? bandsOfArea(f.value as never) : []}
          onChange={(x) => setUser('area_m2', areaOfBands(x))}
        />
      );
    default:
      return null;
  }
}

function MaxPriceCard() {
  const { fields } = useIntakeView();
  const sections = useSections();
  const rules = useRules();
  const rates = useRates();
  const [open, setOpen] = useState(false);
  const values = useMemo(() => Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f!.value])), [fields]);
  const band = useMemo(
    () => (rules.status === 'ready' && rates.status !== 'loading' ? deriveMaxPriceBand(values, sections, { rules: rules.data.rules, asOf: nowIso().slice(0, 10), rates: rates.status === 'ready' ? rates.data : null, products: null }) : null),
    [rules, rates, values, sections],
  );
  const edgeLine = (side: '아래쪽' | '위쪽', e: MaxPriceEdge) =>
    C.maxPriceEdge(side, `${eokText(e.input.cashMan + e.input.sellMan)}`, e.input.incomeMan !== null ? eokText(e.input.incomeMan) : null);
  const ruleList = band && band.ok ? [...(band.low.trace?.rules ?? []), ...(band.high.trace?.rules ?? [])] : [];
  return (
    <div className="space-y-2 rounded-card border border-border p-4" data-testid="profile-maxprice">
      <h2 className="text-base font-semibold">{C.maxPriceTitle}</h2>
      {!band ? (
        <p className="text-sm text-ink-sub">{C.maxPriceLoading}</p>
      ) : !band.ok ? (
        <p className="text-sm text-ink-sub" data-testid="profile-maxprice-missing">
          {band.message}
        </p>
      ) : (
        <>
          <p className="flex flex-wrap items-center gap-1 text-xl font-bold" data-testid="profile-maxprice-value">
            <span>{C.maxPrice(eokText(band.low.priceMan), eokText(band.high.priceMan))}</span>
            <span className="rounded bg-warn-bg px-1.5 py-0.5 text-xs font-medium text-warn-text" data-testid="profile-maxprice-badge">
              {C.maxPriceBadge}
            </span>
            <RuleMark rules={ruleList} testId="profile-maxprice-rules" />
          </p>
          <p className="text-xs text-ink-sub">{C.maxPriceUnverified}</p>
          <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="min-h-11 text-sm text-primary-ink" data-testid="profile-maxprice-trace-toggle">
            {C.maxPriceTrace}
          </button>
          {open && (
            <ul className="space-y-1 text-xs text-ink-sub" data-testid="profile-maxprice-trace">
              <li>{edgeLine('아래쪽', band.low)}</li>
              <li>{edgeLine('위쪽', band.high)}</li>
              {band.low.trace && <li className="break-words">{band.low.trace.formula}</li>}
              {band.ruleKeys.length > 0 && <li className="break-words">{band.ruleKeys.join(', ')}</li>}
            </ul>
          )}
          <p className="text-xs text-ink-muted">{MONEY_NOTE}</p>
        </>
      )}
    </div>
  );
}

export default function ProfilePage() {
  const { fields } = useIntakeView();
  const history = useAnalysisStore((s) => s.profileHistory);
  const timing = useAnalysisStore((s) => s.profile?.timing);
  const [params] = useSearchParams();
  const [editing, setEditing] = useState<IntakeKey | null>(() => {
    const e = params.get('edit');
    return e && (INTAKE_KEYS as readonly string[]).includes(e) ? (e as IntakeKey) : null;
  });
  const keys = [...INTAKE_KEYS.filter((k) => k !== 'must'), ...INFERRED_ONLY_KEYS.filter((k) => fields[k])];
  const filled = Object.values(fields).filter(Boolean).length;
  const must = (fields.must?.value as string[] | undefined) ?? [];
  const proHref = useMemo(() => {
    try {
      const u = new URL(currentConditionLink());
      return `${u.pathname}${u.search}${u.hash}`;
    } catch {
      return '/pro';
    }
    // 조건이 바뀔 때마다 다시 만든다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields]);

  return (
    <section className="space-y-6" data-testid="profile-page">
      <div className="space-y-1">
        <h1 className="text-xl font-bold" data-testid="page-title">
          {PAGE_TITLES.profile}
        </h1>
        <p className="text-sm text-ink-sub">{C.lead}</p>
      </div>

      {params.get('timing') === '1' && timing?.startedAt && timing.finishedAt && (
        <p className="text-xs text-ink-muted" data-testid="profile-timing">
          {Q.timing(timingSecOf(timing.startedAt, timing.finishedAt))}
        </p>
      )}

      {filled === 0 && (
        <div className="space-y-2 rounded-card border border-dashed border-border p-4" data-testid="profile-empty">
          <p className="text-sm">{C.emptyAll}</p>
          <div className="flex flex-wrap gap-2">
            <Link to={APP_PATHS.start} className="inline-flex min-h-11 items-center rounded-control bg-primary px-4 text-sm font-semibold text-white">
              {C.start}
            </Link>
            <Link to={APP_PATHS.import} className="inline-flex min-h-11 items-center rounded-control border border-border px-4 text-sm">
              {C.importLink}
            </Link>
          </div>
        </div>
      )}

      <MaxPriceCard />

      <ul className="divide-y divide-border rounded-card border border-border" data-testid="profile-fields">
        {keys.map((k) => {
          const f = fields[k];
          const editable = !(INFERRED_ONLY_KEYS as readonly string[]).includes(k);
          return (
            <li key={k} className="space-y-2 p-3" data-testid={`profile-row-${k}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-ink-sub">{FIELD_LABEL[k]}</span>
                {f && (
                  <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs text-primary-ink" data-testid={`profile-source-${k}`}>
                    {SOURCE_BADGE4[f.source]}
                  </span>
                )}
                {f && (
                  <span className={`text-xs ${f.confirmed ? 'text-primary-ink' : 'text-warn'}`} data-testid={`profile-status-${k}`}>
                    {f.confirmed ? C.done : C.notConfirmed}
                  </span>
                )}
              </div>
              <p className={`break-words text-base ${f ? 'font-semibold' : 'text-ink-muted'}`} data-role="name" data-testid={`profile-value-${k}`}>
                {f ? valueText(k, f.value) : C.empty}
              </p>
              {f?.basis && f.source === 'derived' && (
                <p className="text-xs text-ink-sub" data-testid={`profile-basis-${k}`}>
                  {C.basisPrefix}: {f.basis}
                </p>
              )}
              {isMoneyKey(k) && <p className="text-xs text-ink-muted">{MONEY_NOTE}</p>}
              <div className="flex gap-2">
                {f && !f.confirmed && (
                  <button type="button" onClick={() => confirmIntake([k])} className="min-h-11 flex-1 rounded-control border border-primary-border px-3 text-sm text-primary-ink" data-testid={`profile-confirm-${k}`}>
                    {C.confirm}
                  </button>
                )}
                {editable && (
                  <button type="button" aria-expanded={editing === k} onClick={() => setEditing(editing === k ? null : k)} className="min-h-11 flex-1 rounded-control border border-border px-3 text-sm text-ink-sub" data-testid={`profile-edit-${k}`}>
                    {editing === k ? C.cancel : C.edit}
                  </button>
                )}
              </div>
              {editing === k && (
                <div className="space-y-2" data-testid={`profile-editor-${k}`}>
                  <Editor k={k} f={f} onDone={() => setEditing(null)} />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="space-y-2" data-testid="profile-must">
        <h2 className="text-base font-semibold" id="profile-must-label">
          {C.mustTitle}
        </h2>
        <p className="text-sm text-ink-sub">{C.mustLead}</p>
        {fields.must && (
          <p className="text-xs text-ink-sub">
            <span data-testid="profile-source-must">{SOURCE_BADGE4[fields.must.source]}</span> · {fields.must.confirmed ? C.done : C.notConfirmed}
          </p>
        )}
        <ChipGroup mode="multi" label={C.mustTitle} labelledBy="profile-must-label" columns={2} testId="profile-must-chips" options={MUST_CHOICES.map((c) => ({ value: c.id, label: c.label }))} value={must} onChange={(x) => setUser('must', x.length ? x.sort() : null)} />
      </div>

      <div className="space-y-2" data-testid="profile-history">
        <h2 className="text-base font-semibold">{C.historyTitle}</h2>
        {history.length === 0 ? (
          <p className="text-sm text-ink-sub">{C.historyEmpty}</p>
        ) : (
          <ul className="space-y-2">
            {history.slice(0, 5).map((h, i) => (
              <li key={`${h.updatedAt}-${i}`} className="flex items-center gap-2 text-sm" data-testid={`profile-history-${i}`}>
                <span className="min-w-0 flex-1 truncate text-ink-sub">{C.historyItem(h.updatedAt.slice(0, 16).replace('T', ' '), Object.keys(h.fields).length)}</span>
                <button type="button" onClick={() => revertIntakeTo(i)} className="min-h-11 shrink-0 rounded-control border border-border px-3" data-testid={`profile-revert-${i}`}>
                  {C.historyRevert}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2 border-t border-border pt-4" data-testid="profile-footer">
        <p className="text-sm text-ink-sub" data-testid="profile-footer-note">
          {C.footerNote}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link to={APP_PATHS.list} className="inline-flex min-h-11 items-center gap-1 rounded-control bg-primary px-4 text-sm font-semibold text-white" data-testid="profile-to-list">
            {C.toList}
            <span className="text-xs font-normal">({C.listSoon})</span>
          </Link>
          <a href={proHref} className="inline-flex min-h-11 items-center rounded-control border border-border px-4 text-sm" data-testid="profile-to-pro">
            {C.toPro}
          </a>
        </div>
      </div>
    </section>
  );
}
