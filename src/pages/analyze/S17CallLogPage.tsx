/**
 * P18 F S17 통화 기록. 통화 하나 = 기록 하나. 사무소·단지는 S16에서 고른 것을 이어받고 바꿀 수 있다.
 * - 단지별로 시간순. 호가가 있으면 추정 범위와 나란히 위치만("추정 범위(…) 안"·"범위보다 n% 위/아래"), 판단 문구 없음.
 * - "다음 연락": 오늘 이후(오늘 포함) 날짜순, 지난 것은 "지난 일정"으로 접음.
 * - store callLogs(이 기기 localStorage, 최대 300건 — 넘으면 이 앱 확인 모달 후 오래된 것부터 지움).
 * - CSV: 브라우저에서 Blob으로 만든다(네트워크 없음, UTF-8 BOM). 전부 지우기: callLogs·callPrep·contactPlan(즐겨찾기는 남김).
 */
import NumMark from '../../components/NumMark';
import { useMemo, useState } from 'react';
import ScreenLayout, { LoadingNote } from './ScreenLayout';
import ConfirmDialog from '../../components/ConfirmDialog';
import { useContactData } from './contactData';
import { gangnamLoaders } from '../../data/loadGangnam';
import { areaBand, officetelBand } from '../../engine/areaBand';
import {
  askingPosition,
  callLogsCsv,
  callLogsFileName,
  groupLogsByComplex,
  nextContacts,
  unaskedFields,
  validateCallLog,
} from '../../lib/callLog';
import { formatManShort } from '../../lib/money';
import { todaySeoul } from '../../lib/depositNotes';
import { CALL_MEMO_MAX, callPrepKey, type CallLog } from '../../store/contacts';
import { useAnalysisStore } from '../../store/analysis';
import type { FavoritePlace } from '../../lib/contactPlaces';
import TermText from '../../components/TermText';

export const S17_STORAGE_NOTE = '기록은 이 기기의 브라우저에만 저장돼요. 브라우저 데이터를 지우면 사라져요';
export const S17_FULL_TITLE = '기록이 300건이에요';
export const S17_FULL_BODY = '가장 오래된 기록을 지우고 새 기록을 저장할까요?';
export const S17_CLEAR_TITLE = '통화 기록을 전부 지울까요?';
export const S17_CLEAR_BODY = '통화 기록·통화 준비·연락할 곳 목록을 지워요. 즐겨찾기는 남아요.';
export const UNASKED_TEXT = '아직 못 물어봄';

const FIELD_LABEL: Record<string, string> = {
  listing: '매물',
  askingMan: '호가',
  unit: '동·층·향',
  moveIn: '입주 가능일',
  maintenanceMan: '관리비',
  lien: '융자',
  tenant: '세입자',
};

const num = (t: string): number | null => {
  const v = Number(t.replace(/[,\s]/g, ''));
  return t.trim() === '' || !Number.isFinite(v) ? null : v;
};

function emptyLog(brokerId: string, complexKey: string, today: string): CallLog {
  return {
    id: '',
    brokerId,
    complexKey,
    callDate: today,
    listing: null,
    askingMan: null,
    unitDong: '',
    unitFloor: '',
    unitFacing: '',
    areaM2: null,
    moveIn: '',
    maintenanceMan: null,
    tenant: null,
    tenantDepositMan: null,
    tenantRentMan: null,
    tenantEnd: '',
    lien: null,
    memo: '',
    nextContactDate: null,
    createdAt: '',
  };
}

function useEstimateLookup() {
  const est = gangnamLoaders.estimates.useData();
  const oEst = gangnamLoaders.officetelEstimates.useData();
  return (place: FavoritePlace | undefined) => {
    if (!place || place.kind === 'parcel' || !place.band) return null;
    const file = place.kind === 'officetel' ? oEst.data : est.data;
    const row = file?.rows.find((r) => r.complex_id === place.id && r.area_band === place.band);
    if (!row || row.low_man === null || row.high_man === null) return null;
    return {
      low: row.low_man,
      high: row.high_man,
      perM2: row.per_m2 && row.target_area_m2
        ? {
            low: Math.round((row.low_man / row.target_area_m2) * 10) / 10,
            high: Math.round((row.high_man / row.target_area_m2) * 10) / 10,
          }
        : null,
    };
  };
}

export default function S17CallLogPage() {
  const d = useContactData();
  const contacts = useAnalysisStore((s) => s.contactPlan);
  const callPrep = useAnalysisStore((s) => s.callPrep);
  const logs = useAnalysisStore((s) => s.callLogs);
  const addCallLog = useAnalysisStore((s) => s.addCallLog);
  const removeCallLog = useAnalysisStore((s) => s.removeCallLog);
  const clearContacts = useAnalysisStore((s) => s.clearContacts);
  const today = useMemo(() => todaySeoul(), []);
  const estimateOf = useEstimateLookup();

  // S16에서 마지막으로 연 준비 화면의 사무소·단지를 이어받는다
  const lastPrep = useMemo(() => {
    const e = Object.entries(callPrep).sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt))[0];
    return e ? contacts.find((c) => callPrepKey(c.brokerId, c.complexKey) === e[0]) : contacts[0];
  }, [callPrep, contacts]);
  const [form, setForm] = useState<CallLog>(() =>
    emptyLog(lastPrep?.brokerId ?? '', lastPrep?.complexKey ?? '', today),
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, setPending] = useState<CallLog | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const set = (patch: Partial<CallLog>) => setForm((f) => ({ ...f, ...patch }));

  const pairKey = `${form.brokerId}|${form.complexKey}`;
  const brokerName = (id: string) => d.brokerById.get(id)?.name ?? id;
  const placeName = (key: string) => {
    const p = d.placeByKey.get(key);
    return p ? `${p.name}${p.bandLabel ? ` ${p.bandLabel}` : ''}` : key;
  };

  const submit = () => {
    const log: CallLog = {
      ...form,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    const errs = validateCallLog(log);
    setErrors(errs);
    if (errs.length) return;
    if (addCallLog(log) === 'full') {
      setPending(log);
      return;
    }
    setForm(emptyLog(form.brokerId, form.complexKey, today));
  };

  const download = () => {
    const csv = callLogsCsv(logs, { place: placeName, broker: brokerName });
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = callLogsFileName(today);
    a.click();
    URL.revokeObjectURL(url);
  };

  const grouped = groupLogsByComplex(logs);
  const nc = nextContacts(logs, today);
  const input = 'rounded-control border border-border px-2 py-1 text-sm';

  const position = (l: CallLog): string | null => {
    if (l.askingMan === null) return null;
    const p = d.placeByKey.get(l.complexKey);
    const e = estimateOf(p);
    if (!p || !e || !p.band) return null;
    const inputBand =
      l.areaM2 === null ? null : p.kind === 'officetel' ? officetelBand(l.areaM2) : areaBand(l.areaM2);
    return askingPosition({
      askingMan: l.askingMan,
      areaM2: l.areaM2,
      areaBandOfInput: inputBand,
      estimateBand: p.band,
      low: e.low,
      high: e.high,
      perM2: e.perM2,
    }).text;
  };
  const checkedQs = (l: CallLog) =>
    (callPrep[callPrepKey(l.brokerId, l.complexKey)]?.questions ?? [])
      .filter((q) => q.checked)
      .map((q) => q.id);

  return (
    <ScreenLayout id="S17">
      <p className="mb-4 rounded-card bg-warn-bg px-4 py-2 text-sm text-warn-text" data-testid="s17-storage-note">
        {S17_STORAGE_NOTE}
      </p>
      {!d.ready ? (
        <LoadingNote error={d.error} />
      ) : (
        <div className="grid gap-6 min-[1400px]:grid-cols-2">
          <form
            className="space-y-3 rounded-card border border-border bg-white p-4 text-sm"
            data-testid="s17-form"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <h2 className="text-base font-semibold">통화 기록 남기기</h2>
            <label className="block">
              중개사무소 · 단지
              <select
                className={`${input} mt-1 w-full`}
                value={pairKey}
                data-testid="log-pair"
                onChange={(e) => {
                  const [b, c] = e.target.value.split('|');
                  set({ brokerId: b ?? '', complexKey: c ?? '' });
                }}
              >
                {!contacts.length && <option value="|">담은 중개사무소 없음</option>}
                {contacts.map((c) => (
                  <option key={`${c.brokerId}|${c.complexKey}`} value={`${c.brokerId}|${c.complexKey}`}>
                    {brokerName(c.brokerId)} · {placeName(c.complexKey)}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label>
                통화일
                <input type="date" className={`${input} mt-1 w-full`} value={form.callDate} onChange={(e) => set({ callDate: e.target.value })} data-testid="log-date" />
              </label>
              <fieldset>
                <legend>매물</legend>
                <div className="mt-1 flex gap-2">
                  {(['yes', 'no', 'unknown'] as const).map((v) => (
                    <label key={v} className="flex items-center gap-1">
                      <input type="radio" name="listing" checked={form.listing === v} onChange={() => set({ listing: v })} data-testid={`log-listing-${v}`} />
                      {{ yes: '있음', no: '없음', unknown: '모름' }[v]}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label>
                호가(만 원)
                <input inputMode="numeric" className={`${input} mt-1 w-full`} value={form.askingMan ?? ''} onChange={(e) => set({ askingMan: num(e.target.value) })} data-testid="log-asking" />
              </label>
              <label>
                <TermText text="전용면적(㎡)" />
                <input aria-label="전용면적(㎡)" inputMode="decimal" className={`${input} mt-1 w-full`} value={form.areaM2 ?? ''} onChange={(e) => set({ areaM2: num(e.target.value) })} data-testid="log-area" />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input aria-label="동" placeholder="동" className={input} value={form.unitDong} onChange={(e) => set({ unitDong: e.target.value })} />
              <input aria-label="층" placeholder="층" className={input} value={form.unitFloor} onChange={(e) => set({ unitFloor: e.target.value })} />
              <input aria-label="향" placeholder="향" className={input} value={form.unitFacing} onChange={(e) => set({ unitFacing: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label>
                입주 가능일
                <input className={`${input} mt-1 w-full`} placeholder="날짜 또는 예: 협의" value={form.moveIn} onChange={(e) => set({ moveIn: e.target.value })} />
              </label>
              <label>
                관리비(월, 만 원)
                <input inputMode="decimal" className={`${input} mt-1 w-full`} value={form.maintenanceMan ?? ''} onChange={(e) => set({ maintenanceMan: num(e.target.value) })} />
              </label>
            </div>
            <fieldset>
              <legend>세입자</legend>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {(['none', 'yes'] as const).map((v) => (
                  <label key={v} className="flex items-center gap-1">
                    <input type="radio" name="tenant" checked={form.tenant === v} onChange={() => set({ tenant: v })} />
                    {v === 'none' ? '없음' : '있음'}
                  </label>
                ))}
                {form.tenant === 'yes' && (
                  <>
                    <input aria-label="세입자 보증금(만 원)" placeholder="보증금(만 원)" className={`${input} w-28`} value={form.tenantDepositMan ?? ''} onChange={(e) => set({ tenantDepositMan: num(e.target.value) })} />
                    <input aria-label="세입자 월세(만 원)" placeholder="월세(만 원)" className={`${input} w-24`} value={form.tenantRentMan ?? ''} onChange={(e) => set({ tenantRentMan: num(e.target.value) })} />
                    <input aria-label="세입자 만기" placeholder="만기" className={`${input} w-28`} value={form.tenantEnd} onChange={(e) => set({ tenantEnd: e.target.value })} />
                  </>
                )}
              </div>
            </fieldset>
            <fieldset>
              <legend>융자</legend>
              <div className="mt-1 flex gap-2">
                {(['none', 'yes', 'unknown'] as const).map((v) => (
                  <label key={v} className="flex items-center gap-1">
                    <input type="radio" name="lien" checked={form.lien === v} onChange={() => set({ lien: v })} />
                    {{ none: '없음', yes: '있음', unknown: '모름' }[v]}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block">
              메모({form.memo.length.toLocaleString('ko-KR')}/{CALL_MEMO_MAX.toLocaleString('ko-KR')}자)
              <textarea className={`${input} mt-1 h-20 w-full`} value={form.memo} onChange={(e) => set({ memo: e.target.value })} data-testid="log-memo" />
            </label>
            <label className="block">
              다음 연락일
              <input type="date" className={`${input} mt-1`} value={form.nextContactDate ?? ''} onChange={(e) => set({ nextContactDate: e.target.value || null })} data-testid="log-next" />
            </label>
            {errors.length > 0 && (
              <ul className="text-xs text-warn-text" role="alert" data-testid="log-errors">
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
            <button type="submit" className="rounded-control bg-primary px-4 py-2 font-semibold text-white" data-testid="log-save">
              기록 저장
            </button>
          </form>

          <div className="space-y-4">
            <section className="rounded-card border border-border bg-white p-4 text-sm" data-testid="s17-next-contacts">
              <h2 className="text-base font-semibold">다음 연락</h2>
              {nc.upcoming.length === 0 ? (
                <p className="text-ink-muted">잡힌 다음 연락이 없어요</p>
              ) : (
                <ul className="mt-1">
                  {nc.upcoming.map((l) => (
                    <li key={l.id} data-testid="upcoming">
                      {l.nextContactDate} · {brokerName(l.brokerId)} · {placeName(l.complexKey)}
                    </li>
                  ))}
                </ul>
              )}
              {nc.past.length > 0 && (
                <div className="mt-2">
                  <button type="button" aria-expanded={showPast} className="text-xs text-ink-muted underline" onClick={() => setShowPast((v) => !v)} data-testid="past-toggle">
                    지난 일정 {nc.past.length}건
                  </button>
                  {showPast && (
                    <ul className="mt-1 text-ink-muted">
                      {nc.past.map((l) => (
                        <li key={l.id} data-testid="past">
                          {l.nextContactDate} · {brokerName(l.brokerId)} · {placeName(l.complexKey)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>

            <section className="rounded-card border border-border bg-white p-4 text-sm" data-testid="s17-logs">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold">통화 기록 {logs.length}건</h2>
                <button type="button" className="ml-auto rounded-control border border-border px-2 py-1 text-xs disabled:opacity-40" disabled={!logs.length} onClick={download} data-testid="csv">
                  CSV 내려받기
                </button>
                <button type="button" className="rounded-control border border-border px-2 py-1 text-xs" onClick={() => setClearOpen(true)} data-testid="clear-all">
                  전부 지우기
                </button>
              </div>
              {[...grouped.entries()].map(([key, list]) => (
                <div key={key} className="mt-3" data-testid="log-group">
                  <h3 className="font-semibold">{placeName(key)}</h3>
                  <ol className="mt-1 space-y-2">
                    {list.map((l) => {
                      const pos = position(l);
                      const unasked = unaskedFields(l, checkedQs(l));
                      return (
                        <li key={l.id} className="rounded-control bg-surface px-3 py-2" data-testid="log-item">
                          <p>
                            {l.callDate} · {brokerName(l.brokerId)}
                            {l.listing && ` · 매물 ${{ yes: '있음', no: '없음', unknown: '모름' }[l.listing]}`}
                          </p>
                          {l.askingMan !== null && (
                            <p>
                              호가 {formatManShort(l.askingMan)}
                              {pos && (
                                <span className="ml-1 text-ink-sub" data-testid="log-position">
                                  · {pos}
                                </span>
                              )}
                              {(() => {
                                const p = d.placeByKey.get(l.complexKey);
                                const e = estimateOf(p);
                                return p && e && p.kind !== 'parcel' ? (
                                  <NumMark kind="est-range" k={`${p.id}|${p.band}`} lo={e.low} hi={e.high} complex={p.id} area={p.band ?? undefined} />
                                ) : null;
                              })()}
                            </p>
                          )}
                          {l.memo && <p className="whitespace-pre-wrap text-ink-sub">{l.memo}</p>}
                          {unasked.length > 0 && (
                            <p className="text-xs text-warn-text" data-testid="log-unasked">
                              {UNASKED_TEXT}: {unasked.map((f) => FIELD_LABEL[f] ?? f).join(', ')}
                            </p>
                          )}
                          <button type="button" className="text-xs text-ink-muted underline" onClick={() => removeCallLog(l.id)}>
                            이 기록 지우기
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ))}
            </section>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={pending !== null}
        title={S17_FULL_TITLE}
        body={S17_FULL_BODY}
        confirmLabel="오래된 것 지우고 저장"
        onConfirm={() => {
          if (pending) addCallLog(pending, true);
          setPending(null);
          setForm(emptyLog(form.brokerId, form.complexKey, today));
        }}
        onCancel={() => setPending(null)}
      />
      <ConfirmDialog
        open={clearOpen}
        title={S17_CLEAR_TITLE}
        body={S17_CLEAR_BODY}
        confirmLabel="전부 지우기"
        onConfirm={() => {
          clearContacts();
          setClearOpen(false);
        }}
        onCancel={() => setClearOpen(false)}
      />
    </ScreenLayout>
  );
}
