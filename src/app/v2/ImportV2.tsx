/**
 * DS3-4 새 가져오기 화면 `/import`(시안 app-02e·02f·02g 모바일 · web-W7 데스크톱). 탭 [붙여 넣기 | 바로 연결](주소 해시 #paste·#connect).
 * 붙여 넣기: 옛 화면과 같은 엔진(domain/aiAnswer parseAiAnswer → lib/intakeStore importIntoProfile, 추론 INF-01~05) — 이 기기 안에서만, LLM·네트워크 없음.
 *   읽기 전에 전화번호·이메일 모양을 지운다(src/shared/feedback maskFeedbackBody 재사용). 붙여 넣은 글은 저장·전송하지 않고 읽은 뒤 비운다.
 *   결과 "이렇게 이해했어요": 질문 일곱 개 칸마다 ✓ 찾음 / ? 못 찾음, 사용자가 말하지 않았는데 추론 규칙(INF)이 채운 값(출처 derived)은 '추측'(D410).
 *   ✎ → 그 질문(`/start?step=n&from=import`) → 다음을 누르면 결과로 돌아옴. 모바일은 화면이 바뀌고(`?view=understood`), 데스크톱은 오른쪽 열.
 *   "맞아요, 단지 보기"는 보이는 확인 전 값을 확인됨으로 바꾸고 `/list`(옛 화면 [모두 맞아요]와 같은 함수 confirmIntake).
 * 바로 연결: MCP 연결 주소(lib/mcpUrl — 사이트 주소 + /api/mcp, 하드코딩 없음) 복사 · 3단계 · 더보기. 앱별 연결 상태는 확인할 저장소가 없어 줄을 두지 않는다(D409).
 *   AI가 보낸 조건(조건 링크·연결 코드 — `/pro` 길)이 같은 칸에 들어와 있으면 "받은 조건 보기"로 같은 결과 화면.
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import promptText from '../../../data-src/import-prompt.md?raw';
import { plain } from '../../copy/plain';
import { plainImport } from '../../copy/plainImport';
import { parseAiAnswer } from '../../domain/aiAnswer';
import { confirmIntake, importIntoProfile, useIntakeView } from '../../lib/intakeStore';
import { setPurposeWithPreselect } from '../../lib/purposeStore';
import { mcpUrl } from '../../lib/mcpUrl';
import { maskFeedbackBody } from '../../shared/feedback';
import type { IntakeFields, IntakeKey } from '../../domain/intakeProfile';
import Button from '../../ui/Button';
import GlassCard from '../../ui/GlassCard';
import MoreRow from '../../ui/MoreRow';
import Segmented from '../../ui/Segmented';
import StatusBadge from '../../ui/StatusBadge';
import { HelpTip, LinkButton, TwoLineTitle } from './parts';
import { STEPS, STEP_FIELD, editStepHref } from './steps';
import { useIsDesktop, type ViewportOverride } from './useIsDesktop';
import { valuePlainText } from './v2Values';

const ConnectCodeV2 = lazy(() => import('./ConnectCodeV2'));

const I = plainImport;
/** DS10 S11(D541) 연결 확인이 부르는 주소(같은 사이트 — 서버가 답하는지만) */
export const HEALTH_URL = '/api/health';
type Tab = 'paste' | 'connect';
export const tabOfHash = (hash: string): Tab => (hash === '#connect' ? 'connect' : 'paste');
/** '추측' = 사용자가 말하지 않았는데 추론 규칙(INF-01~05)이 채운 값(출처 derived — 옛 화면 배지 '추론'과 같은 값) */
const GUESS_SOURCES: ReadonlySet<string> = new Set(['derived']);
const AI_SOURCES: ReadonlySet<string> = new Set(['llm', 'said', 'derived']);

/** 질문 밖이지만 추론 규칙(INF-01·02)이 채우는 칸 — 결과에 함께 보이고 고치기는 직접 고르기의 그 줄로 */
const EXTRA_KEYS = ['property_types', 'area_m2'] as const;
export interface UnderstoodRow {
  id: string;
  key: IntakeKey;
  label: string;
  found: boolean;
  guess: boolean;
  value: string;
  confirmed: boolean;
  href: string;
}
/** 결과 줄(질문 일곱 개 순서 + 집 종류·평수) */
export function understoodRows(fields: IntakeFields): UnderstoodRow[] {
  const row = (id: string, key: IntakeKey, label: string, href: string): UnderstoodRow => {
    const f = fields[key];
    return { id, key, label, href, found: !!f, guess: !!f && GUESS_SOURCES.has(f.source), value: f ? valuePlainText(key, f.value) : '', confirmed: !!f?.confirmed };
  };
  return [
    ...STEPS.map((k, i) => row(k, STEP_FIELD[k], plain.start.q[k].label, editStepHref(i + 1))),
    ...EXTRA_KEYS.map((k) => row(k, k, plain.profile.rows[k], `/profile?open=${k}`)),
  ];
}
/** 가져오기·연결로 들어온 값이 있는지(받은 조건 보기) */
export const hasAiValues = (fields: IntakeFields): boolean => Object.values(fields).some((f) => !!f && AI_SOURCES.has(f.source));

function useCopied(): [boolean, () => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(() => setOn(false), 2000);
    return () => window.clearTimeout(t);
  }, [on]);
  return [on, () => setOn(true)];
}

export function Understood({ fields, onDone, asPage = false }: { fields: IntakeFields; onDone: () => void; asPage?: boolean }) {
  const rows = understoodRows(fields);
  const missing = rows.find((r) => !r.found);
  return (
    <GlassCard as="section" pad="lg" aria-labelledby="v2-imp-und" data-testid="import-understood">
      {asPage ? (
        <h1 id="v2-imp-und" className="v2-title" data-testid="page-title" tabIndex={-1}>
          {I.understoodTitle}
        </h1>
      ) : (
        <h2 id="v2-imp-und" className="v2-h2 v2-h2--sm">
          {I.understoodTitle}
        </h2>
      )}
      <ul className="v2-imp__rows">
        {rows.map((r) => (
          // 글 검사: 항목 이름만 카드 줄, 값은 사용자 자료라 뺌(이름 칸과 같은 취급 — data-copy-ignore, D410)
          <li key={r.id} className="v2-imp__row" data-testid={`und-row-${r.id}`} data-found={r.found ? '1' : '0'}>
            <StatusBadge kind={r.found ? 'ok' : 'unknown'} withMark>
              <span className="pb-sr">{r.found ? I.found : I.notFound}</span>
            </StatusBadge>
            <span className="v2-imp__row-name" data-copy="card-line">
              {r.label}
            </span>
            <span className={`v2-imp__row-val${r.found ? '' : ' v2-imp__row-val--none'}`} data-role="name" data-copy-ignore="">
              {r.found ? r.value : I.notFound}
            </span>
            {r.guess && (
              <span className="v2-guess" data-badge="tag" data-testid={`und-guess-${r.id}`}>
                {I.guess}
              </span>
            )}
            <Link to={r.href} className="v2-imp__edit" aria-label={`${r.label} ${I.edit}`} data-testid={`und-edit-${r.id}`}>
              <span aria-hidden="true" data-copy-ignore="">
                ✎
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="v2-note">{I.fixHint}</p>
      <div className="v2-imp__actions">
        {missing && (
          <LinkButton to={missing.href} variant="glass" testId="und-pick-missing">
            {I.pickMissing}
          </LinkButton>
        )}
        <Button variant="primary" onClick={onDone} data-testid="und-go-list">
          {I.goList}
        </Button>
      </div>
    </GlassCard>
  );
}

/** DS8(D513) 조건 링크(`…#c=2.…`)로 들어오면 그 주소를 붙여 넣기 칸에 미리 넣는다(읽기는 사람이 누를 때 — 바로 적용하지 않음) */
export const linkPrefill = (href: string, hash: string): string => (/^#c=/.test(hash) ? href : '');

function PastePane({ onRead }: { onRead: () => void }) {
  const [text, setText] = useState(() => (typeof window === 'undefined' ? '' : linkPrefill(window.location.href, window.location.hash)));
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [copied, markCopied] = useCopied();
  const read = () => {
    // 전화번호·이메일 모양은 읽기 전에 지운다(엔진은 정해진 조건 칸만 읽고 이름은 읽지 않음)
    const r = parseAiAnswer(maskFeedbackBody(text));
    if (!r.ok) {
      setError(I.fail[r.reason]);
      setNote(null);
      return;
    }
    setError(null);
    const keys = importIntoProfile(r);
    // DS10 S12-4(D570) 링크에 목적(`&purpose=`)이 있으면 목적도(이 기기에만 · 판정은 바꾸지 않음 — D171). 링크 > 저장값(P53)
    if (r.from === 'link' && r.link.purpose) setPurposeWithPreselect(r.link.purpose);
    setNote(keys.length ? `${keys.length}${I.readCount}` : I.noValues);
    // 붙여 넣은 글은 읽은 뒤 비운다(저장·전송하지 않음)
    setText('');
    if (keys.length) onRead();
  };
  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setText(t);
    } catch {
      /* 권한 거부 — 조용히 무시 */
    }
  };
  const copyAsk = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      markCopied();
    } catch {
      /* 복사 못 함 — 더보기 안내대로 직접 */
    }
  };
  return (
    <GlassCard as="section" pad="lg" aria-label={I.pasteLabel} data-testid="import-paste-pane">
      <label htmlFor="v2-import-paste" className="pb-sr">
        {I.pasteLabel}
      </label>
      <textarea id="v2-import-paste" rows={6} value={text} onChange={(e) => setText(e.target.value)} data-testid="import-paste" />
      <div className="v2-imp__hintrow">
        <span className="v2-chips">
          <Button variant="glass" size="sm" onClick={() => void copyAsk()} data-testid="import-copy-ask">
            {copied ? I.copied : I.copyAsk}
          </Button>
          <Button variant="glass" size="sm" onClick={() => void paste()} data-testid="import-paste-btn">
            {I.pasteButton}
          </Button>
        </span>
      </div>
      <Button variant="primary" full onClick={read} disabled={!text.trim()} data-testid="import-read">
        {I.read}
      </Button>
      {error && (
        <p className="v2-error" role="alert" data-testid="import-error">
          {error}
        </p>
      )}
      {note && (
        <p className="v2-note" role="status" data-testid="import-note">
          {note}
        </p>
      )}
      {/* DS10 S11(D540) 안내 세 줄(질문 복사·붙여 넣기·저장 안 함)은 "?" 하나로 */}
      <HelpTip title={I.askMore.title} bullets={I.askMore.bullets} testId="import-help" />
    </GlassCard>
  );
}

function ConnectPane({ received, onReceived }: { received: boolean; onReceived: () => void }) {
  const url = mcpUrl();
  const [copied, markCopied] = useCopied();
  const [failed, setFailed] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setFailed(false);
      markCopied();
    } catch {
      setFailed(true);
    }
  };
  // DS10 S11(D541) 연결 확인 — 같은 사이트 /api/health가 답하는지만(조건·주소를 보내지 않음, 결과 글 한 줄)
  const [check, setCheck] = useState<'idle' | 'checking' | 'ok' | 'fail'>('idle');
  const runCheck = async () => {
    setCheck('checking');
    try {
      const r = await fetch(HEALTH_URL, { cache: 'no-store' });
      const j = r.ok ? ((await r.json()) as { ok?: unknown }) : null;
      setCheck(j?.ok === true ? 'ok' : 'fail');
    } catch {
      setCheck('fail');
    }
  };
  return (
    <GlassCard as="section" pad="lg" aria-label={I.tabConnect} data-testid="import-connect-pane">
      {/* 주소는 자료(글 검사 밖) — 맨 위에 주소·복사·연결 확인, 단계·예시·막히는 곳은 더보기 안 */}
      <span className="v2-imp__urlbox" data-copy-ignore="">
        <span className="v2-imp__url" data-role="name" data-testid="import-mcp-url">
          <span className="pb-sr">{I.urlLabel}: </span>
          {url}
        </span>
        <Button variant="glass" size="sm" onClick={() => void copy()} data-testid="import-mcp-copy">
          {copied ? I.copied : I.copy}
        </Button>
      </span>
      {failed && (
        <p className="v2-error" role="alert" data-testid="import-mcp-copy-fail">
          {I.copyFailed}
        </p>
      )}
      <div className="v2-imp__actions">
        <Button variant="glass" full onClick={() => void runCheck()} disabled={check === 'checking'} data-testid="import-mcp-check">
          {I.check}
        </Button>
      </div>
      {check !== 'idle' && (
        <p className={check === 'fail' ? 'v2-error' : 'v2-note'} role="status" data-testid="import-mcp-check-result" data-state={check}>
          {check === 'checking' ? I.checking : check === 'ok' ? I.checkOk : I.checkFail}
        </p>
      )}
      {/* DS10 S12-4(D573) 6자리 연결 코드 — 누를 때만 서버에 물음(꺼져 있으면 한 줄) */}
      <Suspense fallback={null}>
        <ConnectCodeV2 onReceived={onReceived} />
      </Suspense>
      <MoreRow status="ok" title={I.apps.claude.title} bullets={[...I.apps.claude.bullets]} />
      <MoreRow status="ok" title={I.apps.chatgpt.title} bullets={[...I.apps.chatgpt.bullets]} />
      <MoreRow status="ok" title={I.examples.title} bullets={[...I.examples.bullets]} />
      <MoreRow status="unknown" title={I.stuck.title} bullets={[...I.stuck.bullets]} />
      <MoreRow status="unknown" title={I.connectMore.title} bullets={[...I.connectMore.bullets]} />
      {received && (
        <div className="v2-imp__actions">
          <Button variant="glass" full onClick={onReceived} data-testid="import-received">
            {I.received}
          </Button>
        </div>
      )}
    </GlassCard>
  );
}

export function ImportV2View({ viewport, initialView }: { viewport?: ViewportOverride; initialView?: 'understood' }) {
  const desk = useIsDesktop(viewport);
  const loc = useLocation();
  const navigate = useNavigate();
  const { fields } = useIntakeView();
  const tab = tabOfHash(loc.hash);
  const understood = initialView === 'understood' || new URLSearchParams(loc.search).get('view') === 'understood';
  const setTab = (t: Tab) => navigate({ search: '', hash: `#${t}` }, { replace: true });
  const showUnderstood = () => navigate({ search: '?view=understood', hash: '#paste' });
  const done = () => {
    const pending = understoodRows(fields)
      .filter((r) => r.found && !r.confirmed)
      .map((r) => r.key);
    if (pending.length) confirmIntake(pending);
    navigate('/list');
  };
  // 모바일 결과 화면(시안 02f): 머리·탭 없이 결과만 + "다시 붙여 넣기"
  if (!desk && understood)
    return (
      <div className="v2-imp" data-copy-screen="import" data-testid="import-v2" data-view="understood">
        <div>
          <Link to={{ search: '', hash: '#paste' }} className="v2-link" data-testid="import-again">
            ‹ {I.again}
          </Link>
        </div>
        <Understood fields={fields} onDone={done} asPage />
      </div>
    );
  const showResult = tab === 'paste' && desk && (understood || hasAiValues(fields));
  return (
    <div className={`v2-imp${desk ? ' v2-imp--desk' : ''}`} data-copy-screen="import" data-testid="import-v2" data-view={understood ? 'understood' : tab}>
      <TwoLineTitle lines={I.title} hi={I.titleHi} testId="page-title" />
      <div className="v2-imp__seg">
        <Segmented
          label={I.tabsLabel}
          options={[
            { value: 'paste', label: I.tabPaste },
            { value: 'connect', label: I.tabConnect },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>
      {tab === 'connect' ? (
        <ConnectPane received={hasAiValues(fields)} onReceived={showUnderstood} />
      ) : showResult ? (
        <div className="v2-imp__cols">
          <PastePane onRead={showUnderstood} />
          <span className="v2-imp__arrow" aria-hidden="true" data-copy-ignore="">
            →
          </span>
          <Understood fields={fields} onDone={done} />
        </div>
      ) : (
        <PastePane onRead={showUnderstood} />
      )}
    </div>
  );
}

export default function ImportV2() {
  return <ImportV2View />;
}
