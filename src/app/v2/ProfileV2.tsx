/**
 * DS3-5 새 직접 고르기 `/profile`(시안 app-02d). 유리 카드 하나에 설정 목록처럼 한 줄씩: 왼쪽 항목 이름, 오른쪽 지금 값(파랑, 없으면 회색 '상관없음') + ›.
 * 줄을 누르면 그 자리에서 칩이 펼쳐진다(한 번에 한 줄만). 항목은 옛 조건 화면(src/app/intake/ProfilePage)이 다루는 칸 그대로(순서는 질문 7개 순서),
 * 돈은 구간 칩만(원값 입력칸 없음 — D276, 그래서 금액 직접 입력 부품은 쓰지 않음). 확인 전 값(AI 기억·추론)은 '추측' 배지 + 펼친 곳에 "맞아요".
 * 아래 고정: "지금 조건에 맞는 단지 N곳"(질문 화면과 같은 계산 useLiveCount) + "N곳 보기" → `/list`. 저장 v19 그대로(옛 화면과 같은 store 함수).
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { plain } from '../../copy/plain';
import { MUST_CHOICES, confirmIntake, nowIso, revertIntakeTo, saveIntake, useIntakeView } from '../../lib/intakeStore';
import {
  BANDS,
  COMMUTE_HUBS,
  COMMUTE_MINUTES,
  INFERRED_ONLY_KEYS,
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
import { useAnalysisStore } from '../../store/analysis';
import { PURPOSES, PURPOSE_LABEL } from '../../domain/purpose';
import { HelpTip } from './HelpTip';
import Chip from '../../ui/Chip';
import GlassCard from '../../ui/GlassCard';
import { LinkButton, TwoLineTitle } from './parts';
import { CountLine } from './countLine';
import { useLiveCount } from './useLiveCount';
import { kidsText, moveInChoiceOf, valuePlainText } from './v2Values';
import type { ViewportOverride } from './useIsDesktop';

const ProfileTools = lazy(() => import('./ProfileTools'));

const P = plain.profile;
const S = plain.start;
const today = () => nowIso().slice(0, 10);
/** '추측' = 아직 확인하지 않은 값(AI 기억·추론 — 옛 화면의 출처 배지 + '확인 전'을 한 배지로, D411) */
const isGuess = (f: IntakeField | undefined) => !!f && !f.confirmed && f.source !== 'default';

/** 줄 순서: 질문 7개 순서(+ 같은 질문 안 덧붙은 칸) → 집 종류 · 평수 · 꼭 필요한 것 */
export const PROFILE_ROWS: readonly IntakeKey[] = ['use', 'cash_band', 'loan', 'income_band', 'homes', 'sell_band', 'commute', 'household', 'move_in_by', 'property_types', 'area_m2', 'must'];

/** DS4 P1: 값이 바뀔 때 화면에 알리는 자리(되돌리기 알림). 화면이 붙어 있을 때만 채워진다 */
let afterChange: (() => void) | null = null;

function setUser<K extends IntakeKey>(k: K, value: IntakeValues[K] | null) {
  saveIntake((p) => setIntakeField(p, k, value, 'user', { at: nowIso() }));
  afterChange?.();
}

/** 순수: 되돌리기 알림을 보여 주는 시간(ms) */
export const UNDO_TOAST_MS = 3000;

/** 값을 바꾸면 3초 동안 "조건을 바꿨어요 · 되돌리기". 되돌리기 = 이력 맨 앞(직전 값)으로 */
function useUndoToast() {
  const [shownAt, setShownAt] = useState<number | null>(null);
  useEffect(() => {
    // 되돌릴 이전 값(이력)이 있을 때만 — 처음 저장(빈 프로필에서)은 되돌릴 곳이 없다
    afterChange = () => {
      if (useAnalysisStore.getState().profileHistory.length > 0) setShownAt(Date.now());
    };
    return () => {
      afterChange = null;
    };
  }, []);
  useEffect(() => {
    if (shownAt === null) return;
    const t = setTimeout(() => setShownAt(null), UNDO_TOAST_MS);
    return () => clearTimeout(t);
  }, [shownAt]);
  return {
    shown: shownAt !== null,
    undo: () => {
      revertIntakeTo(0);
      setShownAt(null);
    },
  };
}

function Chips<V extends string>({ label, options, value, onPick, testId, multi = false }: { label: string; options: readonly { value: V; label: string }[]; value: readonly V[]; onPick: (v: V, on: boolean) => void; testId: string; multi?: boolean }) {
  return (
    <div className="v2-chips" role="group" aria-label={label} data-testid={testId} data-multi={multi ? '1' : undefined}>
      {options.map((o) => (
        <Chip key={o.value} selected={value.includes(o.value)} onToggle={(on) => onPick(o.value, on)}>
          {o.label}
        </Chip>
      ))}
    </div>
  );
}

function Editor({ k, f }: { k: IntakeKey; f: IntakeField | undefined }) {
  const label = P.rows[k];
  const v = f?.value;
  const one = <V extends string>(opts: readonly { value: V; label: string }[], cur: V | undefined, set: (x: V) => void) => (
    <Chips label={label} testId={`v2p-edit-${k}`} options={opts} value={cur ? [cur] : []} onPick={(x) => set(x)} />
  );
  const band = (g: 'cash' | 'income' | 'sell') => one(BANDS[g].map((b) => ({ value: b.id, label: bandLabel(b) })), v as string | undefined, (x) => setUser(k, x as never));
  switch (k) {
    case 'use':
      return one((['live', 'later', 'rent'] as const).map((x) => ({ value: x, label: S.use[x] })), v as never, (x) => setUser('use', x));
    case 'cash_band':
      return band('cash');
    case 'income_band':
      return band('income');
    case 'sell_band':
      return band('sell');
    case 'loan':
      return one(
        [
          { value: 'yes', label: S.yes },
          { value: 'no', label: S.no },
        ],
        f ? (v ? 'yes' : 'no') : undefined,
        (x) => setUser('loan', x === 'yes'),
      );
    case 'homes':
      return one((['none', 'one_sell', 'one_keep', 'two_plus'] as const).map((x) => ({ value: x, label: S.homes[x] })), v as never, (x) => setUser('homes', x));
    case 'commute': {
      const c = v as Commute | undefined;
      const hub = c && 'hubId' in c ? c.hubId : undefined;
      return (
        <>
          {one([...COMMUTE_HUBS.map((h) => ({ value: h.id, label: h.name })), { value: 'any', label: S.any }], c ? ('any' in c ? 'any' : c.hubId) : undefined, (x) =>
            setUser('commute', x === 'any' ? { any: true } : { hubId: x, minutes: c && 'minutes' in c ? c.minutes : 40 }),
          )}
          {hub && (
            <>
              <h3 className="v2-h3">{S.q.commute.sub}</h3>
              <Chips label={S.q.commute.sub} testId="v2p-edit-minutes" options={COMMUTE_MINUTES.map((m) => ({ value: String(m), label: `${m}분` }))} value={c && 'minutes' in c ? [String(c.minutes)] : []} onPick={(x) => setUser('commute', { hubId: hub, minutes: Number(x) })} />
            </>
          )}
        </>
      );
    }
    case 'household': {
      const h = v as Household | undefined;
      return (
        <>
          {one((['single', 'couple', 'couple_kids', 'other'] as const).map((x) => ({ value: x, label: S.household[x] })), h?.kind, (x) =>
            setUser('household', x === 'couple_kids' ? { kind: x, kids: h?.kids ?? 1 } : { kind: x }),
          )}
          {h?.kind === 'couple_kids' && (
            <>
              <h3 className="v2-h3">{S.q.household.subKids}</h3>
              <Chips label={S.q.household.subKids} testId="v2p-edit-kids" options={[1, 2, 3].map((n) => ({ value: String(n), label: kidsText(n) }))} value={[String(h.kids ?? 1)]} onPick={(x) => setUser('household', { ...h, kids: Number(x) })} />
            </>
          )}
        </>
      );
    }
    case 'move_in_by':
      return one(MOVE_IN_CHOICES.map((c) => ({ value: c, label: S.moveIn[c] })), moveInChoiceOf(v as string | undefined, today()), (x) => setUser('move_in_by', moveInFromChoice(x, today())));
    case 'property_types': {
      const cur = (v as ('apartment' | 'officetel')[] | undefined) ?? [];
      return (
        <Chips
          multi
          label={label}
          testId="v2p-edit-property_types"
          options={(['apartment', 'officetel'] as const).map((x) => ({ value: x, label: P.types[x] }))}
          value={cur}
          onPick={(x, on) => {
            const next = on ? [...new Set([...cur, x])] : cur.filter((y) => y !== x);
            setUser('property_types', next.length ? next : null);
          }}
        />
      );
    }
    case 'area_m2': {
      const cur = f ? bandsOfArea(f.value as never) : [];
      return (
        <Chips
          multi
          label={label}
          testId="v2p-edit-area_m2"
          options={(['10', '20', '30', '40'] as const).map((b) => ({ value: b, label: P.area[b] }))}
          value={cur}
          onPick={(x, on) => {
            const next = on ? [...new Set([...cur, x])] : cur.filter((y) => y !== x);
            setUser('area_m2', areaOfBands(next));
          }}
        />
      );
    }
    case 'must': {
      const cur = (v as string[] | undefined) ?? [];
      return (
        <Chips
          multi
          label={label}
          testId="v2p-edit-must"
          options={MUST_CHOICES.map((c) => ({ value: c.id, label: P.must[c.id as keyof typeof P.must] ?? c.label }))}
          value={cur}
          onPick={(x, on) => {
            const next = on ? [...new Set([...cur, x])] : cur.filter((y) => y !== x);
            setUser('must', next.length ? next.sort() : null);
          }}
        />
      );
    }
    default:
      return null;
  }
}
/**
 * DS12-A(D585) 목적 = 조건 입력/수정의 첫 줄(옛 지도 위 `목적 ✎` 상자에서 옮김). 목적은 카드 장단점 줄·상세 "나에게 중요한 것" 순서만 바꾼다
 * (맞춤 판정·목록 순서는 그대로, D171). 저장은 store purpose 그대로(이 기기에만). "?" 안 설명도 함께 옮김.
 */
function PurposeRow() {
  const purpose = useAnalysisStore((s) => s.purpose);
  const setPurpose = useAnalysisStore((s) => s.setPurpose);
  const [open, setOpen] = useState(false);
  return (
    <li className="v2-prof__item" data-testid="v2p-row-purpose" data-purpose={purpose} data-open={open ? '1' : undefined}>
      <button type="button" className="v2-prof__head" aria-expanded={open} aria-controls="v2p-body-purpose" onClick={() => setOpen((o) => !o)} data-copy-role="disclosure" data-testid="v2p-head-purpose">
        <span className="v2-prof__name">{P.purposeRow}</span>
        <span className={`v2-prof__val${purpose === 'unset' ? ' v2-prof__val--any' : ''}`} data-role="name" data-testid="v2p-val-purpose">
          {PURPOSE_LABEL[purpose]}
        </span>
        <span className="v2-prof__chev" aria-hidden="true" />
      </button>
      {open && (
        <div id="v2p-body-purpose" className="v2-prof__body" data-testid="v2p-body-purpose">
          <div className="v2-chips" role="radiogroup" aria-label={P.purposeGroup} data-testid="v2p-purpose-pick">
            {PURPOSES.map((p) => (
              <span key={p} data-testid={`v2p-purpose-${p}`}>
                <Chip
                  selected={purpose === p}
                  onToggle={() => {
                    setPurpose(p);
                    setOpen(false);
                  }}
                >
                  {PURPOSE_LABEL[p]}
                </Chip>
              </span>
            ))}
          </div>
          <HelpTip title={P.purposeHelpTitle} bullets={P.purposeHelp} testId="v2p-purpose-help" inline />
        </div>
      )}
    </li>
  );
}

export function ProfileV2View({ initialOpen }: { viewport?: ViewportOverride; initialOpen?: IntakeKey }) {
  const { fields } = useIntakeView();
  const [params] = useSearchParams();
  // `?open=<칸>`(가져오기 결과 ✎) 또는 옛 `?edit=<칸>` → 그 줄을 펼친 채로
  const [open, setOpen] = useState<IntakeKey | null>(() => {
    if (initialOpen) return initialOpen;
    const q = params.get('open') ?? params.get('edit');
    return q && (PROFILE_ROWS as readonly string[]).includes(q) ? (q as IntakeKey) : null;
  });
  const n = useLiveCount(fields);
  const toast = useUndoToast();
  // 지금 칸에 이어 붙은 칸(소득은 대출을 쓸 때, 팔 집 돈은 팔 집이 있을 때 — 옛 질문 화면과 같은 규칙) + 추론으로만 생기는 칸(있을 때, 읽기만)
  const rows = PROFILE_ROWS.filter((k) => (k === 'income_band' ? fields.loan?.value === true || !!fields.income_band : k === 'sell_band' ? fields.homes?.value === 'one_sell' || !!fields.sell_band : true));
  const inferred = INFERRED_ONLY_KEYS.filter((k) => fields[k]);
  // DS10 S11(D540) 결과 먼저: 고른 조건(값 있음)과 지금 연 줄만 보이고, 나머지는 "더 고르기" 안(아무것도 안 골랐으면 모두 보임)
  const all = [...rows, ...inferred];
  const anySet = all.some((k) => !!fields[k]);
  // 들어올 때 아무것도 안 골랐으면 이번 방문 내내 모든 줄(고르는 도중 다른 줄이 사라지지 않게)
  const [showAll] = useState(() => !anySet);
  const [moreOpen, setMoreOpen] = useState(false);
  const shownRow = (k: IntakeKey) => showAll || moreOpen || !!fields[k] || open === k;
  const hiddenCount = all.filter((k) => !shownRow(k)).length;
  return (
    <div className="v2-prof" data-copy-screen="profile" data-testid="profile-v2">
      <TwoLineTitle lines={P.title} hi={P.titleHi} testId="page-title" />
      <GlassCard pad="md">
        <ul className="v2-prof__list" data-testid="v2p-rows">
          <PurposeRow />
          {all.filter(shownRow).map((k) => {
            const f = fields[k];
            const editable = !(INFERRED_ONLY_KEYS as readonly IntakeKey[]).includes(k);
            const isOpen = open === k && editable;
            const val = f ? valuePlainText(k, f.value) : '';
            const guess = isGuess(f);
            const bodyId = `v2p-body-${k}`;
            return (
              <li key={k} className="v2-prof__item" data-testid={`v2p-row-${k}`} data-open={isOpen ? '1' : undefined}>
                <button type="button" className="v2-prof__head" aria-expanded={editable ? isOpen : undefined} aria-controls={editable ? bodyId : undefined} disabled={!editable} onClick={() => setOpen(isOpen ? null : k)} data-copy-role="disclosure" data-testid={`v2p-head-${k}`}>
                  <span className="v2-prof__name">{P.rows[k]}</span>
                  <span className={`v2-prof__val${val ? '' : ' v2-prof__val--any'}`} data-role="name" data-testid={`v2p-val-${k}`}>
                    {val || P.any}
                  </span>
                  {guess && (
                    <span className="v2-guess" data-testid={`v2p-guess-${k}`}>
                      {P.guess}
                    </span>
                  )}
                  {editable && <span className="v2-prof__chev" aria-hidden="true" />}
                </button>
                {isOpen && (
                  <div id={bodyId} className="v2-prof__body" data-testid={`v2p-body-${k}`}>
                    <Editor k={k} f={f} />
                    <div className="v2-chips v2-prof__extra">
                      {guess && (
                        <Chip onToggle={() => confirmIntake([k])}>
                          {P.confirm}
                        </Chip>
                      )}
                      {f && (
                        <Chip onToggle={() => setUser(k, null)}>
                          {P.clear}
                        </Chip>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {hiddenCount > 0 && (
          <button type="button" className="v2-prof__more" aria-expanded={false} data-copy-role="disclosure" onClick={() => setMoreOpen(true)} data-testid="v2p-more">
            {P.moreRows} <span aria-hidden="true">⌄</span>
          </button>
        )}
      </GlassCard>
      {/* DS10 S12-4(D570~D572) 조건 링크·바뀐 기록·돈 계산 더 보기(접힌 도구 — 이 화면 묶음 밖) */}
      <Suspense fallback={null}>
        <ProfileTools fields={fields} />
      </Suspense>
      <div className="v2-prof__foot">
        {toast.shown && (
          <div className="v2-prof__toast" role="status" data-testid="v2p-undo-toast">
            <span>{P.changed}</span>
            <button type="button" className="v2-prof__undo" onClick={toast.undo} data-testid="v2p-undo">
              {P.undo}
            </button>
          </div>
        )}
        {/* DS10 S11(D540) 개수는 아래 단추가 보여 줘 글자는 화면 읽기 프로그램에만(바뀌면 읽어 줌) */}
        <span className="v2-prof__pill pb-sr">
          <CountLine n={n} label={P.count} unit={P.countUnit} testId="v2p-count" />
        </span>
        <LinkButton to="/list" variant="primary" full testId="v2p-go-list">
          {n === null ? P.showWait : `${n.toLocaleString('ko-KR')}${P.showSuffix}`}
        </LinkButton>
      </div>
    </div>
  );
}

export default function ProfileV2() {
  return <ProfileV2View />;
}
