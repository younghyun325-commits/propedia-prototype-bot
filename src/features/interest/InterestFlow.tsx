/**
 * P43 D 인스펙터 흐름 카드: 관심 단지를 고르면 지금 단지 카드 대신 ① 단지 확인 → ② 근처 중개사 → ③ 대화 준비가 위에서 아래로.
 * - 카드 머리에 단계 표시("1/3")만, 잠그지 않음(앞 단계를 건너뛰어도 뒤 카드를 연다). 기본은 ①만 펼침, 펼친 상태는 단지별로 uiPrefs에 기억.
 * - ① = 기존 대시보드 단지 카드(DashAppCard)의 flow 모양(Inspector가 만들어 넘김).
 * - ② = P18 brokersNear(단지 안 → 같은 법정동) 결과를 "가까운 순"으로. 점수·평점·순위·추천·광고·번호 라벨 없음.
 *   펼쳐져 있는 동안만 지도에 회색 점(appLayer.brokerDots), 접거나 다른 단지를 고르면 지운다.
 * - ③ = 물어볼 것(P18 규칙 그대로 + 물어봤음 체크 저장) · 내 조건 요약(conditionForm 이름) · 통화 대본(접힘) · 대화 기록(P18 형식 그대로) · [전체 복사].
 *   돈 정보는 기본 끔("내 예산 범위 넣기"를 켜면 구간만, 이 켬/끔은 저장하지 않음 — 다시 열면 늘 끔).
 * 네트워크로 보내는 것 없음(자료는 같은 출처 /data/… 파일, 관심 단지·체크·기록은 이 브라우저에만).
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import DashPanel from '../../components/dash/DashPanel';
import ListRow from '../../components/dash/ListRow';
import Accordion from '../../components/dash/Accordion';
import TermText from '../../components/TermText';
import { useAnalysisStore, listingUse } from '../../store/analysis';
import { favoriteKey } from '../../store/favorites';
import { useUiPrefs, interestOpenOf } from '../../store/uiPrefs';
import { telHref, type Broker } from '../../data/brokers';
import { gangnamLoaders } from '../../data/loadGangnam';
import { complexGosiLines } from '../../lib/gosiView';
import { useConditionProfile } from '../../lib/conditionProfileStore';
import { getScreen } from '../../screens';
import { useAppLayer, type AppPoint } from '../map/state/appLayer';
import { useInterestData, type InterestAgents } from './useInterestData';
import { talkModel } from './talkModel';
import {
  AGENTS_COPY,
  AGENTS_PAGE,
  FLOW_STEPS,
  TALK_COPY,
  agentCopyText,
  askedIn,
  flowStepMark,
  monthDay,
} from '../../lib/interestCopy';
import type { BrokersFile } from '../../data/brokers';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function CopyButton({ text, label, testId }: { text: string; label: string; testId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <button
      type="button"
      onClick={() => void copyText(text).then((ok) => setMsg(ok ? TALK_COPY.copied : TALK_COPY.copyFailed))}
      className="shrink-0 whitespace-nowrap rounded-control border border-border px-2 py-0.5 text-xs hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-indigo"
      data-testid={testId}
      aria-live="polite"
    >
      {msg ?? label}
    </button>
  );
}

// ── ② 근처 중개사 ───────────────────────────────────────

function AgentRow({ b, dist }: { b: Broker; dist: number | null }) {
  const tel = telHref(b.phone);
  return (
    <li className="flex items-start gap-1" data-testid="agent-row" data-id={b.id} data-dist={dist ?? ''}>
      <div className="min-w-0 flex-1">
        <ListRow
          title={b.name || '(사무소명 없음)'}
          meta={dist !== null ? AGENTS_COPY.dist(dist) : AGENTS_COPY.noDist}
          sub={<span data-role="name">{b.address || AGENTS_COPY.noAddress}</span>}
        />
      </div>
      <span className="flex shrink-0 items-center gap-1 pt-1.5">
        {tel && (
          <a
            href={tel}
            className="whitespace-nowrap rounded-control border border-border px-2 py-0.5 text-xs text-primary-ink hover:bg-white"
            aria-label={`${b.name} ${AGENTS_COPY.call}`}
            data-testid="agent-tel"
          >
            {AGENTS_COPY.call}
          </a>
        )}
        <CopyButton text={agentCopyText(b)} label={AGENTS_COPY.copy} testId="agent-copy" />
      </span>
    </li>
  );
}

export function AgentsBody({ agents, file, ready }: { agents: InterestAgents | undefined; file: BrokersFile | null; ready: boolean }) {
  const [limit, setLimit] = useState<number>(AGENTS_PAGE);
  if (!ready) return <p className="text-xs text-ink-muted" role="status">{AGENTS_COPY.loading}</p>;
  if (!file || file.status !== 'ok' || !agents) return <p className="text-xs text-ink-muted" data-testid="agents-nodata">{AGENTS_COPY.noData}</p>;
  const n = agents.items.length;
  return (
    <div className="space-y-1.5 text-xs" data-testid="agents-body">
      <p className="font-semibold" data-testid="agents-head">
        {AGENTS_COPY.head(n, agents.counts.in_complex)}
      </p>
      <p className="text-ink-muted" data-testid="agents-source" data-proper-noun="source-title">
        {[file.source?.title, file.source_as_of ? `기준일 ${file.source_as_of}` : null, file.terms].filter(Boolean).join(' · ')}
      </p>
      {n === 0 ? (
        <p className="text-ink-sub" data-testid="agents-none">
          {AGENTS_COPY.none}
        </p>
      ) : (
        <>
          <p className="text-ink-muted" data-testid="agents-sort">
            <TermText text={`${AGENTS_COPY.sort} · ${AGENTS_COPY.basis}`} />
          </p>
          <ul className="space-y-0.5" data-testid="agents-list">
            {agents.items.slice(0, limit).map((it) => (
              <AgentRow key={it.broker.id} b={it.broker} dist={it.dist_m} />
            ))}
          </ul>
          {n > limit && (
            <button type="button" onClick={() => setLimit((l) => l + AGENTS_PAGE)} className="text-brand-indigo hover:underline" data-testid="agents-more">
              {AGENTS_COPY.more(n - limit)}
            </button>
          )}
          <p className="text-ink-muted">{AGENTS_COPY.note}</p>
        </>
      )}
    </div>
  );
}

/** 카드가 펼쳐진 동안만 지도 점(보이는 줄만, 번호 없음). 접히거나 바뀌면 지운다 */
function useBrokerDots(open: boolean, agents: InterestAgents | undefined) {
  useEffect(() => {
    if (!open || !agents) {
      if (useAppLayer.getState().brokerDots.length) useAppLayer.setState({ brokerDots: [] });
      return;
    }
    const dots = agents.items
      .slice(0, AGENTS_PAGE)
      .filter((it) => it.broker.lon !== null && it.broker.lat !== null)
      .map((it) => ({ id: it.broker.id, lon: it.broker.lon!, lat: it.broker.lat! }));
    useAppLayer.setState({ brokerDots: dots });
    return () => useAppLayer.setState({ brokerDots: [] });
  }, [open, agents]);
}

// ── ③ 대화 준비 ─────────────────────────────────────────

function TalkBody({ p, favKey, bandLabel }: { p: AppPoint; favKey: string; bandLabel: string | null }) {
  const use = useAnalysisStore((s) => listingUse(s));
  const loanPlanned = useAnalysisStore((s) => s.funding.loanChoice === 'use');
  const asked = useAnalysisStore((s) => s.interestAsked[favKey]);
  const toggleAsked = useAnalysisStore((s) => s.toggleInterestAsked);
  const callLogs = useAnalysisStore((s) => s.callLogs);
  const profile = useConditionProfile();
  const gosi = gangnamLoaders.gosi.useData();
  const d = useInterestData();
  const [moneyOn, setMoneyOn] = useState(false);
  const [all, setAll] = useState(false);
  const hasProject = complexGosiLines(gosi.data ?? null, p.complexId).length > 0;
  const m = useMemo(
    () => talkModel({ placeName: p.name, bandLabel, assetType: p.assetType, use, hasProject, profile, moneyOn, loanPlanned }),
    [p.name, bandLabel, p.assetType, use, hasProject, profile, moneyOn, loanPlanned],
  );
  const askedSet = new Set(asked ?? []);
  const shown = all ? m.questions : m.questions.slice(0, AGENTS_PAGE);
  const logs = callLogs.filter((l) => l.complexKey === favKey).sort((a, b) => b.callDate.localeCompare(a.callDate));
  return (
    <div className="space-y-2 text-xs" data-testid="talk-body">
      <section aria-labelledby={`talk-q-${p.complexId}`}>
        <h3 id={`talk-q-${p.complexId}`} className="font-semibold" data-role="title">
          {TALK_COPY.questions}
        </h3>
        <ol className="mt-1 space-y-0.5" data-testid="talk-questions">
          {shown.map((q) => (
            <li key={q.id} className="flex items-start gap-1.5" data-testid="talk-question" data-id={q.id}>
              <input
                type="checkbox"
                className="mt-0.5"
                checked={askedSet.has(q.id)}
                aria-label={TALK_COPY.askedLabel(q.text)}
                onChange={() => toggleAsked(favKey, q.id)}
                data-testid="talk-asked"
              />
              <span className="min-w-0 flex-1" data-role="name">
                <TermText text={q.text} />
              </span>
            </li>
          ))}
        </ol>
        {m.questions.length > AGENTS_PAGE && (
          <button type="button" onClick={() => setAll((v) => !v)} className="mt-0.5 text-brand-indigo hover:underline" data-testid="talk-more">
            {all ? TALK_COPY.fold : TALK_COPY.more(m.questions.length - AGENTS_PAGE)}
          </button>
        )}
      </section>
      <section className="space-y-1" data-testid="talk-summary">
        <h3 className="font-semibold" data-role="title">
          {TALK_COPY.mine}
        </h3>
        <dl className="space-y-0.5">
          {m.summary.map((s) => (
            <div key={s.label} className="flex gap-2" data-testid="talk-summary-line" data-label={s.label}>
              <dt className="w-24 shrink-0 text-ink-muted">{s.label}</dt>
              <dd className="min-w-0 flex-1" data-role="name">
                <TermText text={s.value} />
              </dd>
            </div>
          ))}
        </dl>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" role="switch" aria-checked={moneyOn} checked={moneyOn} onChange={(e) => setMoneyOn(e.target.checked)} data-testid="talk-money" />
          {TALK_COPY.moneyToggle}
        </label>
        <p className="text-ink-muted">
          <TermText text={TALK_COPY.moneyHelp} />
        </p>
      </section>
      <Accordion title={TALK_COPY.script} summary={TALK_COPY.scriptSummary} testId="talk-script">
        <ol className="space-y-0.5" data-testid="talk-script-lines">
          {m.script.map((l, i) => (
            <li key={i} data-role="name">
              <TermText text={l} />
            </li>
          ))}
        </ol>
        <div className="mt-1">
          <CopyButton text={m.script.join('\n')} label={TALK_COPY.copy} testId="talk-script-copy" />
        </div>
      </Accordion>
      <section className="space-y-1" data-testid="talk-logs">
        <h3 className="font-semibold" data-role="title">
          {TALK_COPY.logs}
        </h3>
        {logs.length === 0 ? (
          <p className="text-ink-muted">{TALK_COPY.logsNone}</p>
        ) : (
          <ul className="space-y-0.5">
            {logs.slice(0, AGENTS_PAGE).map((l) => (
              <li key={l.id} className="rounded-control bg-white/60 px-2 py-1" data-testid="talk-log" data-role="name">
                <span className="font-semibold">{l.callDate}</span> · {d.brokerById.get(l.brokerId)?.name ?? l.brokerId}
                {l.memo ? <span className="block truncate text-ink-sub">{l.memo}</span> : null}
                {l.nextContactDate ? <span className="block text-ink-muted">{TALK_COPY.nextContact(monthDay(l.nextContactDate))}</span> : null}
              </li>
            ))}
          </ul>
        )}
        <Link to={getScreen('S17').path} className="inline-block text-brand-indigo hover:underline" data-testid="talk-log-add">
          {TALK_COPY.logsAdd}
        </Link>
      </section>
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={m.copyAll} label={TALK_COPY.copyAll} testId="talk-copy-all" />
        <span className="text-ink-muted">{TALK_COPY.note}</span>
      </div>
      <span hidden data-testid="talk-asked-count" data-count={askedIn(m.questions, asked ?? [])} data-all={m.questions.length} />
    </div>
  );
}

// ── 세 장 묶음 ───────────────────────────────────────────

export default function InterestFlow({ p, step1 }: { p: AppPoint; step1: ReactNode }) {
  const kind = p.assetType === 'officetel' ? 'officetel' : 'complex';
  const favKey = favoriteKey(kind, p.complexId);
  const fav = useAnalysisStore((s) => s.favorites.find((f) => f.key === favKey));
  const openMap = useUiPrefs((s) => s.interestOpen);
  const setOpen = useUiPrefs((s) => s.setInterestOpen);
  const open = interestOpenOf(openMap, p.complexId);
  const d = useInterestData();
  const agents = d.agentsByKey.get(favKey);
  const asked = useAnalysisStore((s) => s.interestAsked[favKey]);
  useBrokerDots(open[1], agents);
  const place = d.placeByKey.get(favKey);
  const bandLabel = place?.bandLabel ?? null;
  return (
    <div className="space-y-2 p-3" data-testid="interest-flow" data-complex={p.complexId} data-fav={fav ? '1' : '0'}>
      {FLOW_STEPS.map((title, i) => (
        <DashPanel
          key={title}
          title={title}
          badge={flowStepMark(i)}
          collapsible
          open={open[i]}
          onOpenChange={(v) => setOpen(p.complexId, i, v)}
          testId={`flow-card-${i + 1}`}
          action={
            i === 1 && agents ? (
              <span className="text-xs text-ink-muted tabular-nums" data-testid="flow-card-2-count">
                {AGENTS_COPY.summary(agents.items.length)}
              </span>
            ) : i === 2 && asked?.length ? (
              <span className="text-xs text-ink-muted tabular-nums" data-testid="flow-card-3-count">
                {TALK_COPY.askedShort(asked.length)}
              </span>
            ) : undefined
          }
        >
          {i === 0 ? step1 : i === 1 ? <AgentsBody agents={agents} file={d.brokersFile} ready={d.ready} /> : <TalkBody p={p} favKey={favKey} bandLabel={bandLabel} />}
        </DashPanel>
      ))}
    </div>
  );
}
