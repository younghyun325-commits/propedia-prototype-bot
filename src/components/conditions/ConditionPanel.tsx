/**
 * P40 E 내 조건 조회·변경 패널(지도 위에 겹쳐 뜨는 큰 시트, 0-C·D58). 주소 cp=1(열 때 push, 닫으면 뒤로 가기, lib/conditionUiStore).
 * - 창 1100px 이상: 두 칸(왼쪽 묶음 목록 "채움 n/m" + 빈 칸 점, 오른쪽 고른 묶음의 항목 줄). 그보다 좁으면 한 칸(위 묶음 탭, 아래 항목).
 * - 맨 위 StatTile 4개(채운 조건 n/전체 · AI가 추론 · 답에서 정함 · 빈 칸) + [빈 칸 질문으로 채우기](물을 빈 칸이 있을 때만) · [모두 지우기](확인).
 * - 줄 = 항목 이름 · 값(conditionForm valueLabels) · SourceBadge(누르면 출처 설명) · [바꾸기](빈 칸은 "비어 있어요" + [채우기]).
 *   [바꾸기]는 줄 안에서 펼치는 편집 칸이다. 저장하면 출처는 내가 고름(user). 이 값이 '답에서 정함'의 근거면 "다시 정해져요" 안내, 저장 뒤 바뀐 칸을 잠깐 강조.
 * - 항목은 conditionForm에 있는 것만 한 번씩(같은 키가 두 묶음에 없다). 화면 표시 설정(색 기준·3D)은 넣지 않는다.
 * - role="dialog"·aria-modal·포커스 가두기·Esc로 닫기(연 단추로 포커스).
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { CONDITION_GROUPS, EMPTY_TEXT, PREF_LEVEL_LABEL, conditionDef, type ConditionDef, type ConditionGroup } from '../../domain/conditionForm';
import { dependentsByRule } from '../../domain/deriveConditions';
import { pickQuestions } from '../../domain/pickQuestions';
import { clearAllConditions, ensureProfile, resetFieldToAuto, setCondition, useConditionProfile } from '../../lib/conditionProfileStore';
import { changedDerivedKeys, groupRows, itemRows, panelCounts, type ItemRow } from '../../lib/conditionPanelModel';
import { closeConditionPanel, openAiSheet, openQuestionPopup, useConditionUi } from '../../lib/conditionUiStore';
import { AI_FILL_COPY, PANEL_COPY } from '../../lib/conditionCopy';
import { GANGNAM_DONGS } from '../../domain/dongNames';
import StatTile from '../dash/StatTile';
import Accordion from '../dash/Accordion';
import SourceBadge from '../dash/SourceBadge';
import ConfirmDialog from '../ConfirmDialog';
import MoneyInput from '../form/MoneyInput';
import { ConditionChipTools } from './ConditionChipBar';
import LoanWhatIf from './LoanWhatIf';
import PurposeChip from './PurposeChip';
import TypeLensSection from './TypeLensSection';
import { PURPOSE_HIGHLIGHT_MS, PURPOSE_PRESELECTED_CHANGE, isPurposePreselected, purposePreselectedLine } from '../../lib/purposeCopy';
import { LOAN_MOVED_TEXT, LOAN_WHATIF_TITLE } from '../../lib/fitLegendCopy';
import { prefKey, type PrefValue } from '../../engine/conditions/fields';
import { useAnalysisStore } from '../../store/analysis';
import {
  STATION_CHIPS,
  STATION_DEFAULT_M,
  STATION_DESCRIPTION,
  STATION_NOT_WALK,
  STATION_PREF_ID,
  normalizeStationM,
  stationChipLabel,
} from '../../config/station';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';
const PANEL_DONGS = GANGNAM_DONGS.map((d) => ({ bjd_code: d.code, name: d.name }));
/** 두 칸으로 보이는 창 폭(1280·1440은 두 칸, 900은 한 칸) */
export const PANEL_TWO_COL_MIN = 1100;
const HIGHLIGHT_MS = 2500;

function useWindowWidth(): number {
  const [w, setW] = useState(() => (typeof window === 'undefined' ? 1280 : window.innerWidth));
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    // 감시를 붙이기 전에 바뀐 폭도 놓치지 않게 지금 폭을 한 번 읽는다
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w;
}

/** 편집 칸(줄 안에서 펼침) */
function Editor({ def, value, dongs, onSave, onCancel }: { def: ConditionDef; value: unknown; dongs: { bjd_code: string; name: string }[]; onSave: (v: unknown) => void; onCancel: () => void }) {
  const [v, setV] = useState<unknown>(value);
  // P47 D119 역 가까움 기준(m) — 저장은 섹션 preferences.stationM(교육 기준처럼, 화면 기본값 500m)
  const isStation = def.key === prefKey(STATION_PREF_ID);
  const [stationM, setStationM] = useState<number>(() => normalizeStationM(useAnalysisStore.getState().preferences.stationM));
  const btn = (on: boolean) =>
    `rounded-control border px-3 py-1.5 text-sm ${on ? 'border-primary-border bg-primary-soft-gradient font-semibold text-primary-ink' : 'border-border bg-white text-ink hover:bg-surface'}`;
  let body: ReactNode;
  if (def.key === 'funding.chosen')
    body = (
      <div className="space-y-2 text-sm text-ink-sub">
        <p>{PANEL_COPY.chosenHint}</p>
        {value !== null && (
          <button type="button" className={btn(false)} onClick={() => { resetFieldToAuto('funding.chosen'); onCancel(); }} data-testid="panel-reset-chosen">
            {PANEL_COPY.resetChosen}
          </button>
        )}
      </div>
    );
  else if (def.key.startsWith('pref.')) {
    const cur = (v as PrefValue | null) ?? { selected: false, level: 'must' as const };
    const pick = cur.selected ? cur.level : 'off';
    body = (
      <>
        <div className="flex flex-wrap gap-2" role="group" aria-label={def.label}>
          {(['must', 'nice', 'off'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={pick === k} className={btn(pick === k)} onClick={() => setV(k === 'off' ? { selected: false, level: 'must' } : { selected: true, level: k })}>
              {PREF_LEVEL_LABEL[k]}
            </button>
          ))}
        </div>
        {isStation && (
          <div className="space-y-1" data-testid="panel-station-chips">
            <div className="flex flex-wrap gap-2" role="group" aria-label={`${def.label} 기준`}>
              {STATION_CHIPS.map((c) => (
                <button key={c} type="button" aria-pressed={stationM === c} className={btn(stationM === c)} onClick={() => setStationM(c)} data-testid={`panel-station-${c}`}>
                  {stationChipLabel(c)}
                  {c === STATION_DEFAULT_M ? ' · 기본' : ''}
                </button>
              ))}
            </div>
            <p className="text-xs text-ink-sub">{STATION_DESCRIPTION}({STATION_NOT_WALK}).</p>
          </div>
        )}
      </>
    );
  } else if (def.kind === 'number')
    body = <MoneyInput id={`panel-${def.key}`} label={def.label} value={(v as number | null) ?? null} onChange={setV} />;
  else if (def.kind === 'multi') {
    const opts = def.key === 'conditions.dongs' ? dongs.map((d) => ({ value: d.bjd_code, label: d.name })) : Object.entries(def.valueLabels ?? {}).map(([value, label]) => ({ value, label }));
    const cur = Array.isArray(v) ? (v as string[]) : [];
    body = (
      <div className="flex flex-wrap gap-2" role="group" aria-label={def.label}>
        {opts.map((o) => {
          const on = cur.includes(o.value);
          return (
            <button key={o.value} type="button" aria-pressed={on} className={btn(on)} onClick={() => setV(on ? cur.filter((x) => x !== o.value) : [...cur, o.value])}>
              {o.label}
            </button>
          );
        })}
      </div>
    );
  } else
    body = (
      <div className="flex flex-wrap gap-2" role="group" aria-label={def.label}>
        {Object.entries(def.valueLabels ?? {}).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={v === k} className={btn(v === k)} onClick={() => setV(k)}>
            {label}
          </button>
        ))}
      </div>
    );
  const saveable = def.key !== 'funding.chosen';
  // 관심 동은 비우면 강남구 전체(null), 그 밖 여러 개 고르는 항목은 하나 이상
  const valid = def.kind !== 'multi' || def.key === 'conditions.dongs' || (Array.isArray(v) && v.length > 0);
  return (
    <div className="mt-2 space-y-2 rounded-control bg-surface p-3" data-testid={`panel-editor-${def.key}`}>
      {body}
      <div className="flex justify-end gap-2">
        <button type="button" className="rounded-control px-3 py-1 text-sm text-ink-sub hover:bg-white" onClick={onCancel} data-testid="panel-editor-cancel">
          {PANEL_COPY.cancel}
        </button>
        {saveable && (
          <button
            type="button"
            disabled={!valid}
            className="rounded-control bg-brand-indigo px-3 py-1 text-sm font-semibold text-white disabled:opacity-40"
            onClick={() => {
              if (isStation) useAnalysisStore.getState().setSection('preferences', { stationM, stationMigrated: undefined });
              onSave(def.key === 'conditions.dongs' && Array.isArray(v) && !v.length ? null : v);
            }}
            data-testid="panel-editor-save"
          >
            {PANEL_COPY.save}
          </button>
        )}
      </div>
    </div>
  );
}

function Row({ row, open, highlight, onOpen, onClose, dongs, depCount }: {
  row: ItemRow;
  open: boolean;
  highlight: boolean;
  onOpen: () => void;
  onClose: () => void;
  dongs: { bjd_code: string; name: string }[];
  depCount: number;
}) {
  const p = useConditionProfile();
  // P46 D112: '대출' 줄은 묻지 않는다 — "대출 더해 보기로 옮겼어요" + 그 섹션으로 가는 단추(옛 값은 지우지 않음)
  if (row.def.key === 'funding.loanChoice')
    return (
      <li className="rounded-control px-2 py-2" data-testid={`condition-row-${row.def.key}`} data-source={row.source} data-empty="0" data-na="0" data-highlight="0">
        <div className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-ink" data-role="name" data-testid="condition-row-label">
              {row.def.label}
            </span>
            <span className="block truncate text-xs text-ink-sub" data-testid="panel-loan-moved">
              {LOAN_MOVED_TEXT}
            </span>
          </span>
          <button
            type="button"
            className="shrink-0 rounded-control border border-border px-2 py-1 text-xs text-ink hover:bg-surface"
            onClick={() => document.getElementById('panel-loan-whatif')?.focus()}
            data-testid="panel-loan-goto"
          >
            {LOAN_WHATIF_TITLE}
          </button>
        </div>
      </li>
    );
  const save = (v: unknown) => {
    const before = ensureProfile();
    if (setCondition(row.def.key, v, 'user', 'panel')) {
      const after = ensureProfile();
      window.dispatchEvent(new CustomEvent('p40-panel-saved', { detail: changedDerivedKeys(before, after, row.def.key) }));
    }
    onClose();
  };
  return (
    <li
      className={`rounded-control px-2 py-2 ${highlight ? 'bg-primary-soft-gradient ring-1 ring-primary-border' : ''}`}
      data-testid={`condition-row-${row.def.key}`}
      data-source={row.source}
      data-empty={row.empty ? '1' : '0'}
      data-na={row.na ? '1' : '0'}
      data-highlight={highlight ? '1' : '0'}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink" data-role="name" data-testid="condition-row-label">
            {row.def.label}
          </span>
          <span className={`block truncate text-xs ${row.empty ? 'text-warn-text' : 'text-ink-sub'}`} data-role="name" data-testid="condition-row-value">
            {row.empty ? EMPTY_TEXT : row.valueText}
          </span>
        </span>
        {!row.empty && (
          <SourceBadge source={row.source} locked={row.locked} explain={row.explain} explainIsData={!!row.why} testId="condition-row-source" />
        )}
        <button
          type="button"
          aria-expanded={open}
          className="shrink-0 rounded-control border border-border px-2 py-1 text-xs text-ink hover:bg-surface"
          onClick={() => (open ? onClose() : onOpen())}
          data-testid="condition-row-edit"
        >
          {row.empty ? PANEL_COPY.fill : PANEL_COPY.change}
        </button>
      </div>
      {/* P59F D221: 목적이 정한 것은 활용 방식의 기본값뿐 — 그렇게 정해진 값이면 그 사실과 [바꾸기]를 한 줄로 */}
      {row.def.key === 'listing.use' && !row.empty && isPurposePreselected(p.fields['listing.use']) && (
        <p className="mt-1 flex min-w-0 items-center gap-1 text-xs text-ink-sub" data-testid="panel-purpose-preselected">
          <span className="min-w-0 truncate">{purposePreselectedLine(row.valueText)}</span>
          <span aria-hidden="true">·</span>
          <button type="button" className="shrink-0 underline hover:text-ink" onClick={() => (open ? onClose() : onOpen())} data-testid="panel-purpose-preselected-change">
            {PURPOSE_PRESELECTED_CHANGE}
          </button>
        </p>
      )}
      {open && (
        <>
          {depCount > 0 && (
            <p className="mt-1 text-xs text-ink-sub" data-testid="panel-derived-hint">
              {PANEL_COPY.derivedHint(depCount)}
            </p>
          )}
          <Editor def={row.def} value={p.fields[row.def.key]?.value ?? null} dongs={dongs} onSave={save} onCancel={onClose} />
        </>
      )}
    </li>
  );
}

export default function ConditionPanel() {
  const panel = useConditionUi((s) => s.panel);
  const profile = useConditionProfile();
  // P42 A-4 동 이름 표 — 지도 자료를 기다리지 않는다(동 경계 자료와 같은 14개 동, 테스트로 고정)
  const dongs = PANEL_DONGS;
  const width = useWindowWidth();
  const two = width >= PANEL_TWO_COL_MIN;
  const focusDef = panel?.focusKey ? conditionDef(panel.focusKey) : undefined;
  // 고른 묶음: 패널을 (다시) 연 요청(seq)마다 그 항목·묶음으로, 그 뒤로는 사용자가 고른 묶음
  const [sel, setSel] = useState<{ seq: number; group: ConditionGroup }>({ seq: panel?.seq ?? 0, group: focusDef?.group ?? panel?.group ?? 'use' });
  const group: ConditionGroup = panel && sel.seq !== panel.seq ? (focusDef?.group ?? panel.group ?? sel.group) : sel.group;
  const setGroup = (g: ConditionGroup) => setSel({ seq: panel?.seq ?? 0, group: g });
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [hl, setHl] = useState<string[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = panel?.focusKey ? ref.current?.querySelector<HTMLElement>(`[data-testid="condition-row-${panel.focusKey}"] [data-testid="condition-row-edit"]`) : null;
    (el ?? ref.current?.querySelector<HTMLElement>('[data-testid="panel-close"]'))?.focus();
    el?.scrollIntoView?.({ block: 'nearest' });
  }, [panel?.seq, group, panel?.focusKey]);
  useEffect(() => {
    const on = (e: Event) => {
      const keys = (e as CustomEvent<string[]>).detail;
      if (!keys.length) return;
      setHl(keys);
      const t = setTimeout(() => setHl([]), HIGHLIGHT_MS);
      return () => clearTimeout(t);
    };
    window.addEventListener('p40-panel-saved', on);
    return () => window.removeEventListener('p40-panel-saved', on);
  }, []);
  // P53 D176 목적이 활용 방식을 미리 골랐으면 활용 방식 줄을 1.5초 강조(움직임 줄이기면 flashPath를 부르지 않음)
  const pathFlash = useConditionUi((s) => s.pathFlash);
  const flashUse = pathFlash !== null;
  useEffect(() => {
    if (!pathFlash) return;
    const t = setTimeout(() => {
      if (useConditionUi.getState().pathFlash === pathFlash) useConditionUi.setState({ pathFlash: null });
    }, PURPOSE_HIGHLIGHT_MS);
    return () => clearTimeout(t);
  }, [pathFlash]);

  const counts = useMemo(() => panelCounts(profile), [profile]);
  const groups = useMemo(() => groupRows(profile), [profile]);
  const dongName = (b: string) => dongs.find((d) => d.bjd_code === b)?.name ?? b;
  const rows = itemRows(profile, group, dongName);
  const askable = pickQuestions(profile, 3, { auto: false }).length > 0;

  if (!panel) return null;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && !confirm) {
      e.preventDefault();
      closeConditionPanel();
      return;
    }
    if (e.key !== 'Tab' || !ref.current) return;
    const els = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (!els.length) return;
    const first = els[0]!;
    const last = els[els.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const groupList = (
    <ul className={two ? 'space-y-1' : 'flex gap-1 overflow-x-auto'} role="tablist" aria-label={PANEL_COPY.groupsLabel} data-testid="panel-groups">
      {groups.map((g) => (
        <li key={g.id} className={two ? '' : 'shrink-0'}>
          <button
            type="button"
            role="tab"
            aria-selected={group === g.id}
            onClick={() => {
              setGroup(g.id);
              setOpenKey(null);
            }}
            className={`flex w-full items-center gap-2 whitespace-nowrap rounded-control px-3 py-2 text-left text-sm ${group === g.id ? 'bg-brand-indigo/10 font-semibold text-primary-ink' : 'text-ink hover:bg-surface'}`}
            data-testid={`panel-group-${g.id}`}
            data-filled={g.filled}
            data-total={g.total}
          >
            <span className="min-w-0 flex-1" data-role="name">
              {g.label}
            </span>
            <span className="text-xs text-ink-muted">
              채움 <span data-role="name">{g.filled}/{g.total}</span>
            </span>
            {g.needsDot && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-warn-dot" aria-label={PANEL_COPY.empty} data-testid={`panel-group-dot-${g.id}`} />}
          </button>
        </li>
      ))}
    </ul>
  );

  const body = (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/30 p-4" data-testid="condition-panel-backdrop">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="w-full max-w-[1040px] rounded-card bg-white p-5 shadow-lg focus:outline-none"
        data-testid="condition-panel"
        data-layout={two ? 'two' : 'one'}
        data-text-budget="condition-panel"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id={titleId} className="text-lg font-bold text-ink" data-role="title">
            {PANEL_COPY.title}
          </h2>
          <button type="button" onClick={closeConditionPanel} aria-label={PANEL_COPY.close} className="rounded-control p-1 text-ink-muted hover:bg-surface" data-testid="panel-close">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {/* P53 2-2 목적 칩(조건 칸들 맨 앞). 목적은 판정을 바꾸지 않는다(D171) */}
        <div className="mt-2" data-testid="panel-purpose">
          <PurposeChip />
          {/* P55 D186 목적별 유형 칩(목적은 위쪽에 보일 칩만 정하고 켜지 않음)·더 보기·경매 안내 카드 */}
          <TypeLensSection />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="panel-stats">
          <StatTile label={PANEL_COPY.filled} value={<span data-role="name">{counts.filled}/{counts.total}</span>} testId="panel-stat-filled" />
          <StatTile label={PANEL_COPY.llm} value={<span data-role="name">{counts.llm}</span>} testId="panel-stat-llm" />
          <StatTile label={PANEL_COPY.derived} value={<span data-role="name">{counts.derived}</span>} testId="panel-stat-derived" />
          <StatTile label={PANEL_COPY.empty} value={<span data-role="name">{counts.empty}</span>} tone={counts.emptyNeeded ? 'warn' : 'default'} testId="panel-stat-empty" />
        </div>
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          {askable && (
            <button
              type="button"
              className="rounded-control bg-brand-indigo px-3 py-1.5 text-sm font-semibold text-white"
              onClick={(e) => {
                const opener = e.currentTarget;
                closeConditionPanel();
                openQuestionPopup('manual', opener.isConnected ? opener : null);
              }}
              data-testid="panel-ask-empty"
            >
              {PANEL_COPY.askEmpty}
            </button>
          )}
          <button
            type="button"
            className="rounded-control border border-primary-border bg-white px-3 py-1.5 text-sm font-semibold text-primary-ink"
            onClick={(e) => openAiSheet(e.currentTarget)}
            data-testid="panel-ai-fill"
          >
            {AI_FILL_COPY.entry}
          </button>
          <button type="button" className="rounded-control border border-border px-3 py-1.5 text-sm" onClick={() => setConfirm(true)} data-testid="panel-clear-all">
            {PANEL_COPY.clearAll}
          </button>
        </div>
        <div className={`mt-3 ${two ? 'grid grid-cols-[220px_1fr] gap-4' : 'space-y-3'}`}>
          {groupList}
          <ul className="space-y-1" role="tabpanel" aria-label={CONDITION_GROUPS.find((g) => g.id === group)?.label} data-testid="panel-items" data-group={group}>
            {/* P46 D-2 색 기준 패널과 같은 칸(대출 계산·금액·기존 대출 월 상환액). 연소득은 아래 줄 그대로 */}
            {group === 'loan' && (
              <li className="rounded-control border border-border p-2" aria-label={LOAN_WHATIF_TITLE}>
                <h3 id="panel-loan-whatif" tabIndex={-1} className="mb-1 text-sm font-semibold text-ink focus:outline-none" data-role="name">
                  {LOAN_WHATIF_TITLE}
                </h3>
                <LoanWhatIf testId="panel-loan-whatif" income={false} />
              </li>
            )}
            {rows.map((r) => (
              <Row
                key={r.def.key}
                row={r}
                open={openKey === r.def.key}
                highlight={hl.includes(r.def.key) || (flashUse && r.def.key === 'listing.use')}
                onOpen={() => setOpenKey(r.def.key)}
                onClose={() => setOpenKey(null)}
                dongs={dongs}
                depCount={dependentsByRule(profile, r.def.key).length}
              />
            ))}
          </ul>
        </div>
        <div className="mt-3">
          <Accordion title={PANEL_COPY.tools} testId="panel-tools">
            <ConditionChipTools />
          </Accordion>
        </div>
      </div>
      <ConfirmDialog
        open={confirm}
        title={PANEL_COPY.clearConfirmTitle}
        body={PANEL_COPY.clearConfirmBody}
        confirmLabel={PANEL_COPY.clearConfirmOk}
        onConfirm={() => {
          clearAllConditions();
          setConfirm(false);
          setOpenKey(null);
        }}
        onCancel={() => setConfirm(false)}
      />
    </div>
  );
  return typeof document === 'undefined' ? body : createPortal(body, document.body);
}
