/**
 * /dev/ops-call — A11a-2 H 운영자 통화 결과 입력 부품을 픽스처 요청으로 띄우는 개발 화면(개발 전용, 운영 빌드에 없음 — router devRoutes·check:dist).
 * 시각(now)·플래그(통화 켬·허용 번호만)·가정(결제·동의·대본 같음)을 바꿔 canPlaceCall 막힘 이유를 눈으로 본다. 아무 데도 보내지 않는다(전화번호는 글자, tel: 링크 없음).
 */
import { useEffect, useMemo, useState } from 'react';
import CallResultForm from '../../app/ops/CallResultForm';
import { firstPhone } from '../../app/ops/opsCopy';
import { gangnamLoaders } from '../../data/loadGangnam';
import { masterLoader } from '../../app/listup/loadListupData';
import { selectForCheck } from '../../engine/brokers/selectForCheck';
import { buildQuestions } from '../../engine/check/questions';
import { normalizeToggles } from '../../engine/check/toggles';
import { buildCheckScript, scriptHash } from '../../engine/check/script';
import { canPlaceCall, normalizePhone } from '../../engine/calls/canPlaceCall';
import { loadHolidaySource } from '../../engine/calls/holidaySet';
import { bandName } from '../../engine/shared/bandNames';
import { OPS_CALL_FIXTURE as F, OPS_CALL_FIXTURE_MARKER, opsFixtureProfile } from '../../dev/opsCallFixture';

const NONE: ReadonlySet<string> = new Set();
const NO_CALLS: ReadonlyMap<string, { today: number; week: number }> = new Map();
const box = 'inline-flex min-h-11 items-center gap-2 text-sm';

export default function OpsCallDevPage() {
  const master = masterLoader.useData(true);
  const brokers = gangnamLoaders.brokers.useData(true);
  const adj = gangnamLoaders.bjdAdjacency.useData(true);
  const [itemIdx, setItemIdx] = useState(0);
  const [brokerIdx, setBrokerIdx] = useState(0);
  const [nowText, setNowText] = useState<string>(F.defaultNow);
  const [callsEnabled, setCallsEnabled] = useState(false);
  const [allowlistOnly, setAllowlistOnly] = useState(true);
  const [allowThis, setAllowThis] = useState(false);
  const [paid, setPaid] = useState(true);
  const [consented, setConsented] = useState(true);
  const [sameScript, setSameScript] = useState(true);
  const [optOut, setOptOut] = useState<ReadonlySet<string>>(NONE);
  const [today, setToday] = useState(0);
  const [week, setWeek] = useState(0);

  const profile = useMemo(() => opsFixtureProfile(), []);
  const item = F.items[itemIdx]!;
  const script = useMemo(
    () => buildCheckScript({ cxName: item.name, areaBand: item.area, profile, toggles: normalizeToggles(null), budgetMan: null, questions: buildQuestions(profile, F.defaultNow.slice(0, 10)) }),
    [item, profile],
  );
  const [hash, setHash] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void scriptHash(script).then((h) => alive && setHash(h));
    return () => {
      alive = false;
    };
  }, [script]);

  const picks = useMemo(() => {
    if (master.status !== 'ready' || brokers.status !== 'ready') return null;
    const row = master.data.complexes.find((r) => r.cx_id === item.cx_id);
    if (!row) return [];
    const adjacency = adj.status === 'ready' ? adj.data.adjacency : {};
    return selectForCheck({ cx: row, brokers: brokers.data.brokers, adjacency, optOut: NONE, callCounts: NO_CALLS }).selected;
  }, [master, brokers, adj, item]);
  const broker = picks?.[Math.min(brokerIdx, Math.max(0, picks.length - 1))] ?? null;
  const phone = broker && brokers.status === 'ready' ? (brokers.data.brokers.find((b) => b.id === broker.reg_no)?.phone ?? null) : null;

  const now = useMemo(() => {
    const d = new Date(`${nowText}:00+09:00`);
    return Number.isNaN(d.getTime()) ? new Date(`${F.defaultNow}:00+09:00`) : d;
  }, [nowText]);
  // 고른 시각부터 실제 시간처럼 흐르는 시계(타이머가 움직이게) — 기준점은 처음 그릴 때·시각을 바꿀 때
  const [base, setBase] = useState(() => Date.now());
  const clock = useMemo(() => () => new Date(now.getTime() + (Date.now() - base)), [now, base]);
  const decision =
    broker && hash
      ? canPlaceCall({
          now,
          flags: { callsEnabled, allowlistOnly },
          allowlist: new Set(allowThis && phone ? [normalizePhone(firstPhone(phone) ?? '')] : []),
          broker: { reg_no: broker.reg_no, phone: firstPhone(phone) ?? '' },
          optOut,
          counts: { today, week },
          holidays: loadHolidaySource(),
          request: { paid, consents: consented ? ['server_store', 'call_proxy'] : [], approvedScriptHash: hash },
          scriptHash: sameScript ? hash : `${hash}-changed`,
          itemState: { answered: 0, attempted: 0 },
        })
      : null;

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4" data-marker={OPS_CALL_FIXTURE_MARKER} data-testid="ops-call-dev">
      <h1 className="text-xl font-semibold" data-testid="page-title">
        운영자 통화 결과 입력(개발 전용)
      </h1>
      <p className="text-sm text-ink-sub">픽스처 요청 {F.preset} · 실제로 걸거나 보내지 않아요. 시각과 스위치를 바꿔 막힘 이유를 확인해요.</p>
      <fieldset className="space-y-2 rounded-card border border-border p-3" data-testid="ops-dev-controls">
        <legend className="text-sm font-medium">가정</legend>
        <label className={box}>
          단지
          <select className="min-h-11 rounded-control border border-border px-2" value={itemIdx} onChange={(e) => (setItemIdx(Number(e.target.value)), setBrokerIdx(0))}>
            {F.items.map((it, i) => (
              <option key={it.cx_id} value={i}>
                {it.name} · {bandName(it.area)}
              </option>
            ))}
          </select>
        </label>
        <label className={box}>
          사무소
          <select className="min-h-11 rounded-control border border-border px-2" value={brokerIdx} onChange={(e) => setBrokerIdx(Number(e.target.value))} data-testid="ops-dev-broker">
            {(picks ?? []).map((b, i) => (
              <option key={b.reg_no} value={i}>
                {i + 1}. {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className={box}>
          지금 시각(서울)
          <input type="datetime-local" className="min-h-11 rounded-control border border-border px-2" value={nowText} onChange={(e) => {
              setNowText(e.target.value);
              setBase(Date.now());
            }} data-testid="ops-dev-now" />
        </label>
        <div className="flex flex-wrap gap-x-4">
          <label className={box}>
            <input type="checkbox" checked={callsEnabled} onChange={(e) => setCallsEnabled(e.target.checked)} data-testid="ops-dev-calls" /> 통화 켬(CALLS_ENABLED)
          </label>
          <label className={box}>
            <input type="checkbox" checked={allowlistOnly} onChange={(e) => setAllowlistOnly(e.target.checked)} /> 허용 번호만
          </label>
          <label className={box}>
            <input type="checkbox" checked={allowThis} onChange={(e) => setAllowThis(e.target.checked)} /> 이 번호를 허용 목록에
          </label>
          <label className={box}>
            <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} /> 결제 끝남
          </label>
          <label className={box}>
            <input type="checkbox" checked={consented} onChange={(e) => setConsented(e.target.checked)} /> 필수 동의
          </label>
          <label className={box}>
            <input type="checkbox" checked={sameScript} onChange={(e) => setSameScript(e.target.checked)} /> 승인한 대본과 같음
          </label>
          <label className={box}>
            오늘
            <input type="number" min={0} className="min-h-11 w-16 rounded-control border border-border px-2" value={today} onChange={(e) => setToday(Number(e.target.value) || 0)} />
          </label>
          <label className={box}>
            이번 주
            <input type="number" min={0} className="min-h-11 w-16 rounded-control border border-border px-2" value={week} onChange={(e) => setWeek(Number(e.target.value) || 0)} />
          </label>
        </div>
      </fieldset>
      {!broker || !decision ? (
        <p className="text-sm text-ink-sub" aria-busy="true">
          불러오는 중이에요
        </p>
      ) : (
        <CallResultForm
          key={`${item.cx_id}-${broker.reg_no}`}
          broker={{ name: broker.name, reg_no: broker.reg_no, phone }}
          counts={{ today, week }}
          canPlace={decision}
          scriptLines={script.lines.map((l) => l.text)}
          areaBand={item.area}
          clock={clock}
          onOptOut={() => setOptOut(new Set([...optOut, broker.reg_no]))}
        />
      )}
    </main>
  );
}
