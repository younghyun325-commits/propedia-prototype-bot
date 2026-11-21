/**
 * P31 F-2·F-3 질문 3개로 시작(S01 안 단계, 지연 로드). 주소는 S01 그대로 + ?quick=1|2|3|confirm.
 *  ① 이 집을 어떻게 쓸 건가요? ② 어떤 집을 찾나요?(집 종류·평형대, ㎡ 범위는 areaBand.ts 경계에서 계산) ③ 지금 쓸 수 있는 돈은 얼마쯤인가요?
 * ①은 고르면 바로 다음으로, ③은 구간을 고르면 바로 확인 화면으로(누르는 횟수를 줄이려고). 답하지 않은 질문은 기본값.
 * 확인 화면 "나머지는 이렇게 채웠어요": 모든 조건 칩(출처 표시, 같은 편집 창) → [지도에서 보기](S13) · "자금 조달 자세히 넣기"(S02).
 */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AREA_BANDS, AREA_BAND_LABEL, OFFICETEL_BANDS, OFFICETEL_BAND_LABEL, type AreaBand, type OfficetelBand } from '../../engine/areaBand';
import { MoneyInput } from '../../components/form';
import TermText from '../../components/TermText';
import ConditionChipBar from '../../components/conditions/ConditionChipBar';
import { applyConditionChanges, markQuickStart, useConditionProfile } from '../../lib/conditionProfileStore';
import { ASSET_RANGES, QUICK3_RANGE_BASIS, assetRangeLabel, quick3Changes, quick3Sections, type Quick3Answers } from '../../lib/quickStart';
import { bandM2Text } from '../../lib/conditionChips';
import { formatMan } from '../../lib/money';
import { useAnalysisStore } from '../../store/analysis';
import { getScreen } from '../../screens';
import { s13Url } from '../../lib/s13Model';
import { SOURCE_BADGE_LABEL } from '../../lib/dashCopy';

export type Quick3Step = '1' | '2' | '3' | 'confirm';

const USE_Q = [
  { value: 'live', label: '직접 살 거예요', desc: '내가 들어가 사는 집을 찾아요' },
  { value: 'jeonse', label: '전세를 줄 거예요', desc: '전세 세입자를 받아요. 받은 보증금은 나중에 돌려줘야 해요' },
  { value: 'wolse', label: '월세를 줄 거예요', desc: '보증금과 매달 월세를 받아요' },
] as const;

const card = (on: boolean) =>
  `w-full rounded-card border px-5 py-4 text-left ${on ? 'border-primary-border bg-primary-soft-gradient ring-1 ring-primary-border' : 'border-border bg-white hover:border-ink-muted/40'}`;
const chip = (on: boolean) =>
  `inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-control border px-4 text-sm ${on ? 'border-primary-border bg-primary-soft-gradient font-semibold text-primary-ink' : 'border-border bg-white text-ink'}`;
const primary = 'rounded-control bg-primary-gradient px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40';
const secondary = 'rounded-control border border-border bg-white px-4 py-2.5 text-sm text-ink hover:bg-surface';

export default function Quick3Flow({
  step,
  go,
  exitLabel = '처음 화면으로',
  onFinish,
}: {
  step: Quick3Step;
  go: (s: Quick3Step | null) => void;
  /** P38 C-2 지도 위 모달: 첫 화면이 지도라 돌아갈 '처음 화면'이 없어 "나중에 할게요" */
  exitLabel?: string;
  /** P38 C-2 지도 위 모달: 다 답하면 확인 화면 대신 모달을 닫는다(이동하는 화면 없음, 질문·합치기 규칙은 그대로) */
  onFinish?: () => void;
}) {
  const navigate = useNavigate();
  const listing = useAnalysisStore((s) => s.listing);
  const [a, setA] = useState<Quick3Answers>({ loanWanted: false });
  const [manual, setManual] = useState<number | null>(null);
  const types = a.assetTypes ?? listing.assetTypes ?? ['apartment'];

  const finish = (answers: Quick3Answers) => {
    applyConditionChanges(quick3Changes(answers), 'quick3', { extraSections: (s) => quick3Sections(s, answers) });
    markQuickStart(answers.loanWanted === true);
    if (onFinish) onFinish();
    else go('confirm');
  };

  if (step === 'confirm') return <Confirm onMap={() => navigate(mapUrl())} />;

  const n = Number(step);
  return (
    <section className="mx-auto max-w-[720px] space-y-6" aria-labelledby="quick3-title" data-testid="quick3" data-step={step}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-primary-ink" data-testid="quick3-progress">
          {n}/3
        </p>
        <button type="button" className="text-sm text-ink-muted underline-offset-2 hover:underline" onClick={() => go(null)} data-testid="quick3-exit">
          {exitLabel}
        </button>
      </div>
      {step === '1' && (
        <>
          <h2 id="quick3-title" className="text-2xl font-bold text-ink">
            이 집을 어떻게 쓸 건가요?
          </h2>
          <div className="space-y-3" role="group" aria-label="활용 방식">
            {USE_Q.map((o) => (
              <button
                key={o.value}
                type="button"
                aria-pressed={a.use === o.value}
                className={card(a.use === o.value)}
                data-testid={`quick3-use-${o.value}`}
                onClick={() => {
                  setA((v) => ({ ...v, use: o.value }));
                  go('2');
                }}
              >
                <span className="block text-base font-semibold text-ink">{o.label}</span>
                <span className="mt-1 block text-sm text-ink-sub">{o.desc}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {step === '2' && (
        <>
          <h2 id="quick3-title" className="text-2xl font-bold text-ink">
            어떤 집을 찾나요?
          </h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="집 종류">
            {(['apartment', 'officetel'] as const).map((t) => {
              const on = types.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  className={chip(on)}
                  disabled={on && types.length === 1}
                  onClick={() => setA((v) => ({ ...v, assetTypes: on ? types.filter((x) => x !== t) : [...types, t] }))}
                >
                  {t === 'apartment' ? '아파트' : '오피스텔'}
                </button>
              );
            })}
          </div>
          {types.includes('apartment') && (
            <div>
              <p className="mb-2 text-sm font-medium text-ink">
                <TermText text="아파트 평형대(여러 개 고를 수 있어요)" />
              </p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="아파트 평형대">
                {AREA_BANDS.map((b, i) => {
                  const on = (a.aptBands ?? []).includes(b);
                  return (
                    <button
                      key={b}
                      type="button"
                      aria-pressed={on}
                      className={chip(on)}
                      data-testid={`quick3-band-${b}`}
                      onClick={() =>
                        setA((v) => ({ ...v, aptBands: on ? (v.aptBands ?? []).filter((x) => x !== b) : [...(v.aptBands ?? []), b as AreaBand] }))
                      }
                    >
                      {AREA_BAND_LABEL[b]}
                      <span className="text-xs font-normal text-ink-muted">{bandM2Text(i)}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-ink-muted">
                <TermText text="평형대는 전용면적 기준이에요. 고르지 않으면 30평대로 봐요." />
              </p>
            </div>
          )}
          {types.includes('officetel') && (
            <div>
              <p className="mb-2 text-sm font-medium text-ink">오피스텔 면적</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="오피스텔 면적 구간">
                {OFFICETEL_BANDS.map((b) => {
                  const on = (a.offiBands ?? []).includes(b);
                  return (
                    <button
                      key={b}
                      type="button"
                      aria-pressed={on}
                      className={chip(on)}
                      onClick={() =>
                        setA((v) => ({ ...v, offiBands: on ? (v.offiBands ?? []).filter((x) => x !== b) : [...(v.offiBands ?? []), b as OfficetelBand] }))
                      }
                    >
                      {OFFICETEL_BAND_LABEL[b]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
      {step === '3' && (
        <>
          <h2 id="quick3-title" className="text-2xl font-bold text-ink">
            지금 쓸 수 있는 돈은 얼마쯤인가요?
          </h2>
          <div>
            <p className="mb-2 text-sm font-medium text-ink">대출도 같이 볼까요?</p>
            <div className="flex gap-2" role="group" aria-label="대출도 같이 볼까요?">
              <button type="button" aria-pressed={a.loanWanted === true} className={chip(a.loanWanted === true)} onClick={() => setA((v) => ({ ...v, loanWanted: true }))}>
                예
              </button>
              <button type="button" aria-pressed={a.loanWanted !== true} className={chip(a.loanWanted !== true)} onClick={() => setA((v) => ({ ...v, loanWanted: false }))}>
                아니오
              </button>
            </div>
            <p className="mt-2 text-xs text-ink-muted">
              <TermText text="대출을 보려면 연소득이 필요해요. 먼저 대출 없이 보여 주고, 조건 칩에서 대출을 넣을 수 있어요." />
            </p>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-ink">
              <TermText text="보유 자산(합계) 구간" />
            </p>
            <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="보유 자산 구간">
              {ASSET_RANGES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={chip(false)}
                  data-testid={`quick3-range-${r.id}`}
                  onClick={() => finish({ ...a, assets: { rangeId: r.id } })}
                >
                  {assetRangeLabel(r)}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-muted">구간을 고르면 계산에는 구간의 아래쪽 값을 써요.</p>
          </div>
          <div className="rounded-card border border-border bg-white p-4">
            <MoneyInput id="quick3-assets" label="직접 넣기" value={manual} onChange={setManual} hint="현금·예금, 팔 자산, 돌려받을 보증금을 더한 금액" />
            <button type="button" className={`${primary} mt-3`} disabled={manual === null} data-testid="quick3-manual-next" onClick={() => finish({ ...a, assets: { manualMan: manual! } })}>
              이 금액으로 보기
            </button>
          </div>
        </>
      )}
      <div className="flex items-center justify-between border-t border-border pt-4">
        <button type="button" className={secondary} onClick={() => go(n > 1 ? (String(n - 1) as Quick3Step) : null)}>
          이전
        </button>
        {n < 3 ? (
          <button type="button" className={primary} data-testid="quick3-next" onClick={() => go(String(n + 1) as Quick3Step)}>
            다음
          </button>
        ) : (
          <button type="button" className={primary} data-testid="quick3-skip" onClick={() => finish(a)}>
            건너뛰고 확인하기
          </button>
        )}
      </div>
    </section>
  );
}

/** S13으로 가는 주소(관심 동이 있으면 그 동) */
function mapUrl(): string {
  const dongs = useAnalysisStore.getState().conditions.dongs;
  return s13Url({ bjd: dongs?.[0] ?? null });
}

function Confirm({ onMap }: { onMap: () => void }) {
  const p = useConditionProfile();
  const total = p.fields['funding.totalAssetsMan'];
  const stated = total?.source === 'user' && total.basis === QUICK3_RANGE_BASIS && typeof total.value === 'number';
  return (
    <section className="mx-auto max-w-[960px] space-y-5" aria-labelledby="quick3-title" data-testid="quick3" data-step="confirm">
      <h2 id="quick3-title" className="text-2xl font-bold text-ink">
        나머지는 이렇게 채웠어요
      </h2>
      <p className="text-sm text-ink-sub">
        칩마다 값이 어디서 왔는지 보여 줘요. 누르면 고칠 수 있어요. 고친 값은 &lsquo;{SOURCE_BADGE_LABEL.user}&rsquo;으로 고정돼요.
      </p>
      {stated && (
        <p className="rounded-control bg-surface px-4 py-3 text-sm text-ink" data-testid="quick3-range-note">
          계산에는 아래쪽 값 {formatMan(total!.value as number)}을 썼어요. 칩에서 고칠 수 있어요
        </p>
      )}
      <ConditionChipBar screen="quick3" wrap />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={primary} data-testid="quick3-to-map" onClick={onMap}>
          지도에서 보기
        </button>
        <Link to={getScreen('S02').path} className="text-sm font-medium text-primary-ink underline-offset-2 hover:underline" data-testid="quick3-to-s02">
          자금 조달 자세히 넣기
        </Link>
      </div>
    </section>
  );
}
