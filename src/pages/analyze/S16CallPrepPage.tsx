/**
 * P18 E S16 통화 준비. 담은 사무소(S15 contactPlan) 하나를 골라 그 사무소 × 단지의 준비 화면을 연다.
 * 1) 내 조건 카드(항목마다 "통화에서 말하기" 스위치, 기본: 단지·활용 방식·입주 시기·예산·대출 이용 켬 / 소득·자산·대출 상품·보증금 끔)
 * 2) 참고 정보(대본에 들어가지 않음): 추정 시세 범위·등급, 최근 실거래 3건, 전세 중앙값·월세 범위, 사업·고시, 교육 요약(각 줄 기준일)
 * 3) 물어볼 것(체크·순서 바꾸기·지우기·직접 추가) 4) 통화 대본(정해진 틀, lib/callScript.ts) 5) 확인 링크(검색어 없이 페이지만)
 * 입력은 store callPrep(이 기기 localStorage)에만. 대본은 저장하지 않고 매번 만든다. 네트워크로 보내지 않는다.
 */
import NumMark from '../../components/NumMark';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ScreenLayout, { LoadingNote } from './ScreenLayout';
import { useContactData, IROS_URL, SEOUL_LAND_BROKER_URL } from './contactData';
import { gangnamLoaders } from '../../data/loadGangnam';
import { officetelBand } from '../../engine/areaBand';
import { complexGosiLines } from '../../lib/gosiView';
import { educationSummaryLine } from '../../lib/educationView';
import AcademyBreakdown from '../../components/AcademyBreakdown';
import { formatRange } from '../../lib/estimateView';
import { formatManShort } from '../../lib/money';
import { findRange, jeonseLine, wolseLine } from '../../lib/rentRangeView';
import { maxPurchasePrice } from '../../lib/regionsModel';
import { useFundingView } from '../../lib/useFundingModel';
import { s13Url } from '../../lib/s13Model';
import {
  addCustomQuestion,
  buildCallScript,
  conditionItems,
  defaultQuestions,
  moveQuestion,
  scriptText,
  speakMan,
  type ScriptContext,
} from '../../lib/callScript';
import {
  DEFAULT_SPEAK,
  callPrepKey,
  type CallPrepEntry,
  type ContactPlanItem,
} from '../../store/contacts';
import { listingUse, useAnalysisStore } from '../../store/analysis';
import { getScreen, nextButtonLabel } from '../../screens';
import { usePrefetchScreen } from '../../components/usePrefetchScreen';
import type { FavoritePlace } from '../../lib/contactPlaces';
import type { Broker } from '../../data/brokers';
import TermText from '../../components/TermText';

export const S16_STORAGE_NOTE = '켠 항목만 통화 대본에 들어가요. 이 내용은 이 기기에만 저장돼요';
export const S16_REFERENCE_NOTE = '나만 보는 정보예요. 통화 대본에 들어가지 않아요';
export const S16_PICK = '위에서 중개사무소를 하나 골라 주세요';

function RefLine({ text, asOf, testId, mark }: { text: string; asOf: string | null; testId: string; mark?: React.ReactNode }) {
  return (
    <li className="py-0.5" data-testid={testId}>
      <TermText text={text} />
      {mark}
      {asOf && <span className="ml-1 text-xs text-ink-muted">(기준 {asOf})</span>}
    </li>
  );
}

function ReferenceInfo({ place }: { place: FavoritePlace }) {
  const offi = place.kind === 'officetel';
  const est = gangnamLoaders.estimates.useData(place.kind === 'complex');
  const oEst = gangnamLoaders.officetelEstimates.useData(offi);
  const trades = gangnamLoaders.trades.useData(place.kind === 'complex');
  const oTrades = gangnamLoaders.officetelTrades.useData(offi);
  const rents = gangnamLoaders.rentCompare.useData(place.kind === 'complex');
  const ranges = gangnamLoaders.rentRanges.useData();
  const gosi = gangnamLoaders.gosi.useData();
  const edu = gangnamLoaders.complexEducation.useData();
  const academyExclude = useAnalysisStore((s) => s.preferences.academyExclude === true);
  const lines: { key: string; text: string; asOf: string | null; mark?: React.ReactNode }[] = [];
  if (place.kind !== 'parcel' && place.band) {
    const file = offi ? oEst.data : est.data;
    const row = file?.rows.find((r) => r.complex_id === place.id && r.area_band === place.band);
    lines.push({
      key: 'estimate',
      text:
        row && row.low_man !== null && row.high_man !== null
          ? `추정 범위 ${formatRange(row.low_man, row.high_man)} · 신뢰도 ${row.grade ?? '-'}`
          : '추정 시세 없음(비교 거래 부족)',
      asOf: file?.base_month ?? null,
      mark: row ? (
        <NumMark kind="est-range" k={`${place.id}|${place.band}`} lo={row.low_man} hi={row.high_man} complex={place.id} area={place.band} />
      ) : undefined,
    });
    const tr = offi
      ? (oTrades.data?.groups ?? [])
          .filter((g) => place.pnus.some((p) => g.id === `offi:${p}`))
          .flatMap((g) => g.trades)
          .filter((t) => officetelBand(t.area_m2) === place.band)
          .sort((a, b) => b.contract_date.localeCompare(a.contract_date))
      : (trades.data?.groups.find((g) => g.id === place.id && g.band === place.band)?.trades ?? []);
    const recent = tr.slice(0, 3);
    lines.push({
      key: 'trades',
      text: recent.length
        ? `최근 실거래 ${recent
            .map((t) => `${t.contract_date} ${t.floor}층 ${formatManShort(t.price_man)}`)
            .join(' / ')}`
        : '최근 12개월 실거래 없음',
      asOf: (offi ? oTrades.data?.period.to : trades.data?.period.to) ?? null,
    });
    const rc = rents.data?.rows.find((r) => r.complex_id === place.id && r.area_band === place.band);
    if (!offi)
      lines.push({
        key: 'jeonse',
        text:
          rc?.jeonse_median_man != null
            ? `이 단지 전세 중앙값(단지·평형대) ${formatManShort(rc.jeonse_median_man)} (신규 ${rc.jeonse_n}건)`
            : '이 단지·평형대 신규 전세 거래가 적어요',
        asOf: rents.data?.generated_at.slice(0, 10) ?? null,
        mark: <NumMark kind="jeonse-median" k={`${place.id}|${place.band}`} lo={rc?.jeonse_median_man ?? null} />,
      });
    const rr = findRange(ranges.data ?? null, {
      sggCode: '11680',
      bjd: place.bjd_code,
      asset: offi ? 'officetel' : 'apartment',
      band: place.band,
    });
    if (rr) {
      const dong = place.dongName ?? '이 동';
      lines.push({ key: 'range-j', text: jeonseLine(rr, dong), asOf: ranges.data?.period.to ?? null });
      lines.push({
        key: 'range-w',
        text: wolseLine(rr, dong),
        asOf: ranges.data?.period.to ?? null,
        mark: <NumMark kind="wolse-range" k={`${place.bjd_code}|${offi ? 'officetel' : 'apartment'}|${place.band}`} lo={rr.wolse.rent.p25} hi={rr.wolse.rent.p75} />,
      });
    }
  }
  const g = place.kind === 'parcel' ? [] : complexGosiLines(gosi.data ?? null, place.id);
  lines.push({
    key: 'gosi',
    text: g.length
      ? `계획·사업 고시: ${g.map((x) => `${x.name} (${x.stage})`).join(' / ')}`
      : '연결된 계획·사업 고시 없음',
    asOf: g[0]?.asOf ?? gosi.data?.generated_at.slice(0, 10) ?? null,
  });
  const eduRow = place.kind !== 'parcel' && edu.data ? edu.data.complexes.find((c) => c.id === place.id) : undefined;
  if (place.kind !== 'parcel' && edu.data) {
    lines.push({ key: 'edu', text: `교육: ${educationSummaryLine(eduRow, academyExclude)}`, asOf: edu.data.generated_at.slice(0, 10) });
  }
  return (
    <section className="rounded-card border border-border bg-surface p-4 text-sm" data-testid="s16-reference">
      <h2 className="text-base font-semibold">2) 참고 정보</h2>
      <p className="text-xs text-ink-muted">{S16_REFERENCE_NOTE}</p>
      <ul className="mt-2">
        {lines.map((l) => (
          <RefLine key={l.key} text={l.text} asOf={l.asOf} testId={`ref-${l.key}`} mark={l.mark} />
        ))}
      </ul>
      {eduRow && <AcademyBreakdown e={eduRow} testId="s16-academy-breakdown" />}
    </section>
  );
}

function PrepScreen({ item, place, broker }: { item: ContactPlanItem; place: FavoritePlace; broker: Broker }) {
  const view = useFundingView({ productKinds: ['mortgage', 'credit'] });
  const sections = view.sections;
  const gosi = gangnamLoaders.gosi.useData();
  const key = callPrepKey(item.brokerId, item.complexKey);
  const saved = useAnalysisStore((s) => s.callPrep[key]);
  const save = useAnalysisStore((s) => s.saveCallPrep);
  const [big, setBig] = useState(false);
  const [newQ, setNewQ] = useState('');
  const [copied, setCopied] = useState(false);

  const use = listingUse(sections);
  const hasProject = place.kind !== 'parcel' && complexGosiLines(gosi.data ?? null, place.id).length > 0;
  const assetType = place.kind === 'complex' ? 'apartment' : place.kind;
  const chosen = sections.funding.chosen ?? null;
  const budgetMan = chosen?.price ?? maxPurchasePrice(sections, view.model);
  const products = [...(view.mortgageProducts ?? []), ...(view.creditProducts ?? [])];
  const productName = (id: string | null | undefined) => {
    const p = id ? products.find((x) => x.product_id === id) : undefined;
    return p ? `${p.bank} ${p.name}` : null;
  };
  const loanProductText =
    [productName(sections.selectedProducts.mortgage), productName(sections.selectedProducts.credit)]
      .filter(Boolean)
      .join(', ') || null;
  const entry: Omit<CallPrepEntry, 'updatedAt'> = saved ?? {
    speakToggles: { ...DEFAULT_SPEAK },
    moveInWhen: '',
    budgetText: budgetMan ? speakMan(budgetMan) : '',
    questions: defaultQuestions({ use, hasProject, assetType }),
  };
  const put = (patch: Partial<Omit<CallPrepEntry, 'updatedAt'>>) =>
    save(item.brokerId, item.complexKey, { ...entry, ...patch });
  // 준비 화면을 연 적 있음(S16 완료 조건): 처음 열면 계산한 기본값으로 저장한다(자료를 받은 뒤)
  const defaultsReady = gosi.status !== 'loading' && view.status !== 'loading';
  useEffect(() => {
    if (!saved && defaultsReady) save(item.brokerId, item.complexKey, entry);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, defaultsReady]);

  const ctx: ScriptContext = {
    brokerName: broker.name,
    placeName: place.name,
    bandLabel: place.bandLabel,
    assetType,
    use,
    moveInWhen: entry.moveInWhen,
    budgetText: entry.budgetText,
    hasLoan: chosen ? chosen.mortgage + chosen.credit > 0 : sections.funding.loanChoice === 'use',
    incomeMan: sections.loanCommon.annualIncomeMan ?? null,
    assetsMan: (sections.funding.cashMan ?? 0) + (sections.funding.disposableAssetsMan ?? 0) || null,
    loanProductText,
    depositMan:
      use === 'jeonse'
        ? (sections.opportunity.jeonseDepositMan ?? null)
        : use === 'wolse'
          ? (sections.opportunity.wolseDepositMan ?? null)
          : null,
    hasProject,
  };
  const items = conditionItems(ctx);
  // 입주 시기를 비우면 꺼진 것으로 본다
  const toggles = { ...entry.speakToggles, moveIn: entry.speakToggles.moveIn && !!entry.moveInWhen.trim() };
  const script = buildCallScript(ctx, toggles, entry.questions);

  return (
    <div className="space-y-4">
      <section className="rounded-card border border-border bg-white p-4" data-testid="s16-conditions">
        <h2 className="text-base font-semibold">1) 내 조건</h2>
        <p className="text-xs text-ink-muted" data-testid="s16-storage-note">
          {S16_STORAGE_NOTE}
        </p>
        <ul className="mt-2 divide-y divide-border">
          {items.map((c) => (
            <li key={c.key} className="flex flex-wrap items-center gap-3 py-2 text-sm" data-testid={`cond-${c.key}`}>
              <span className="w-36 text-ink-muted">
                <TermText text={c.label} />
              </span>
              <span className="min-w-0 flex-1">
                {c.key === 'moveIn' ? (
                  <input
                    value={entry.moveInWhen}
                    placeholder="예: 2027년 상반기"
                    onChange={(e) => put({ moveInWhen: e.target.value })}
                    className="w-full rounded-control border border-border px-2 py-1"
                    aria-label="입주·계약 희망 시기"
                    data-testid="movein-input"
                  />
                ) : c.key === 'budget' ? (
                  <input
                    value={entry.budgetText}
                    onChange={(e) => put({ budgetText: e.target.value })}
                    className="w-full rounded-control border border-border px-2 py-1"
                    aria-label="예산 범위"
                    data-testid="budget-input"
                  />
                ) : (
                  (c.value !== null && c.value !== undefined ? <TermText text={String(c.value)} /> : <span className="text-ink-muted">없음</span>)
                )}
              </span>
              <label className="flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  role="switch"
                  aria-checked={toggles[c.key] && !(c.empty && c.key !== 'moveIn' && c.key !== 'budget')}
                  checked={toggles[c.key] && !(c.empty && c.key !== 'moveIn' && c.key !== 'budget')}
                  disabled={c.empty && c.key !== 'moveIn' && c.key !== 'budget'}
                  onChange={(e) => put({ speakToggles: { ...entry.speakToggles, [c.key]: e.target.checked } })}
                  data-testid={`speak-${c.key}`}
                />
                통화에서 말하기
              </label>
            </li>
          ))}
        </ul>
      </section>

      <ReferenceInfo place={place} />

      <section className="rounded-card border border-border bg-white p-4" data-testid="s16-questions">
        <h2 className="text-base font-semibold">3) 물어볼 것</h2>
        <ol className="mt-2 space-y-1">
          {entry.questions.map((q, i) => (
            <li key={q.id} className="flex items-center gap-2 text-sm" data-testid="question" data-id={q.id}>
              <input
                type="checkbox"
                checked={q.checked}
                aria-label={q.text}
                onChange={(e) =>
                  put({ questions: entry.questions.map((x) => (x.id === q.id ? { ...x, checked: e.target.checked } : x)) })
                }
              />
              <span className="min-w-0 flex-1">
                <TermText text={q.text} />
              </span>
              <button type="button" className="text-xs disabled:opacity-30" disabled={i === 0} aria-label={`${q.text} 위로`} onClick={() => put({ questions: moveQuestion(entry.questions, q.id, -1) })}>
                ↑
              </button>
              <button type="button" className="text-xs disabled:opacity-30" disabled={i === entry.questions.length - 1} aria-label={`${q.text} 아래로`} onClick={() => put({ questions: moveQuestion(entry.questions, q.id, 1) })}>
                ↓
              </button>
              <button type="button" className="text-xs text-ink-muted" aria-label={`${q.text} 지우기`} data-testid="q-remove" onClick={() => put({ questions: entry.questions.filter((x) => x.id !== q.id) })}>
                지우기
              </button>
            </li>
          ))}
        </ol>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            put({ questions: addCustomQuestion(entry.questions, newQ, `custom-${Date.now()}`) });
            setNewQ('');
          }}
        >
          <input
            value={newQ}
            onChange={(e) => setNewQ(e.target.value)}
            placeholder="직접 추가할 질문"
            className="min-w-0 flex-1 rounded-control border border-border px-2 py-1 text-sm"
            aria-label="직접 추가할 질문"
            data-testid="q-new"
          />
          <button type="submit" className="rounded-control border border-border px-3 py-1 text-sm" data-testid="q-add">
            추가
          </button>
        </form>
      </section>

      <section className="rounded-card border border-primary-border bg-white p-4" data-testid="s16-script">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold">4) 이렇게 말해 보세요</h2>
          <button
            type="button"
            className="ml-auto rounded-control border border-border px-2 py-1 text-xs"
            data-testid="script-copy"
            onClick={() => {
              void navigator.clipboard?.writeText(scriptText(script)).then(() => setCopied(true));
            }}
          >
            {copied ? '복사했어요' : '복사'}
          </button>
          <button type="button" aria-pressed={big} className="rounded-control border border-border px-2 py-1 text-xs" data-testid="script-big" onClick={() => setBig((b) => !b)}>
            글자 크게
          </button>
        </div>
        <ol className={`mt-2 space-y-1.5 ${big ? 'text-xl leading-relaxed' : 'text-sm'}`} data-testid="script-lines">
          {script.map((l, i) => (
            <li key={i} data-part={l.part}>
              {l.text}
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-card border border-border bg-surface p-4 text-sm" data-testid="s16-links">
        <h2 className="text-base font-semibold">5) 확인 링크</h2>
        <ul className="mt-1 list-disc pl-5">
          <li>
            <a href={SEOUL_LAND_BROKER_URL} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="text-primary-ink underline">
              서울부동산정보광장 중개업소 조회(등록 확인)
            </a>
          </li>
          <li>
            <a href={IROS_URL} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="text-primary-ink underline">
              인터넷등기소(등기부등본 열람)
            </a>
          </li>
          {place.kind !== 'parcel' && (
            <li>
              <Link to={s13Url({ bjd: place.bjd_code, complexId: place.id })} className="text-primary-ink underline">
                이 단지를 동네 지도에서 보기
              </Link>
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}

export default function S16CallPrepPage() {
  const d = useContactData();
  const contacts = useAnalysisStore((s) => s.contactPlan);
  const callPrep = useAnalysisStore((s) => s.callPrep);
  const latest = useMemo(() => {
    const ks = Object.entries(callPrep).sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt));
    return contacts.find((c) => ks.some(([k]) => k === callPrepKey(c.brokerId, c.complexKey))) ?? null;
  }, [callPrep, contacts]);
  const [picked, setPicked] = useState<string | null>(null);
  const cur =
    contacts.find((c) => callPrepKey(c.brokerId, c.complexKey) === picked) ?? (picked ? null : latest);
  const next = getScreen('S17');
  const { attach: prefetchRef, onMouseEnter: prefetchHover } = usePrefetchScreen<HTMLAnchorElement>('S17');
  const place = cur ? d.placeByKey.get(cur.complexKey) : undefined;
  const broker = cur ? d.brokerById.get(cur.brokerId) : undefined;

  return (
    <ScreenLayout id="S16">
      {!d.ready ? (
        <LoadingNote error={d.error} />
      ) : contacts.length === 0 ? (
        <section className="rounded-card border border-dashed border-border bg-surface px-4 py-8 text-center" data-testid="s16-empty">
          <p className="text-base font-medium text-ink-sub">아직 담은 중개사무소가 없어요</p>
          <Link to={getScreen('S15').path} className="mt-2 inline-block text-sm text-primary-ink underline">
            중개사무소 찾기로 가기
          </Link>
        </section>
      ) : (
        <>
          <div role="tablist" aria-label="담은 중개사무소" className="mb-4 flex flex-wrap gap-2" data-testid="s16-tabs">
            {contacts.map((c) => {
              const k = callPrepKey(c.brokerId, c.complexKey);
              const b = d.brokerById.get(c.brokerId);
              const p = d.placeByKey.get(c.complexKey);
              const active = cur === c;
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid="s16-tab"
                  onClick={() => setPicked(k)}
                  className={`rounded-control border px-3 py-2 text-left text-sm ${active ? 'border-primary bg-primary-soft' : 'border-border bg-white'}`}
                >
                  <span className="block font-medium">{b?.name ?? c.brokerId}</span>
                  <span className="block text-xs text-ink-muted">
                    {p?.name ?? c.complexKey}
                    {p?.bandLabel ? ` · ${p.bandLabel}` : ''}
                  </span>
                </button>
              );
            })}
          </div>
          {!cur || !place || !broker ? (
            <p className="rounded-card border border-dashed border-border bg-surface px-4 py-6 text-center text-sm text-ink-sub" data-testid="s16-pick">
              {cur ? '이 중개사무소나 단지 정보를 찾지 못했어요(즐겨찾기에서 빠졌을 수 있어요)' : S16_PICK}
            </p>
          ) : (
            <PrepScreen key={callPrepKey(cur.brokerId, cur.complexKey)} item={cur} place={place} broker={broker} />
          )}
        </>
      )}
      <div className="mt-6 flex justify-end">
        <Link to={next.path} ref={prefetchRef} onMouseEnter={prefetchHover} data-testid="s16-next" className="rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white">
          {nextButtonLabel(next)}
        </Link>
      </div>
    </ScreenLayout>
  );
}
