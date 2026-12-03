/**
 * A07-1 E 살 수 있나(확인된 돈 구간이 있을 때만). 평형대별 필요한 내 돈 표 = lib/complexAfford(computeListupMoney 구간 양 끝 × 가격 80% 범위 양 끝으로
 * 지금 자금 모델 + engine/funding fundsNeeded — 새 계산식 없음) + 대출 금액별 표(기존 fundingMix 엔진 — lib/fundingMixModel computeFundingMix, 고른 평형대 가격).
 * 규칙 숫자(LTV·DSR %·금리)는 보이지 않고 결과 금액만 '확인 전' 배지와 함께. 토지거래허가 단지는 실거주 허가 줄 + 규칙 링크·상태 배지.
 */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { MasterRow } from '../../../data/complexMaster';
import type { Regulation } from '../../../data/regulations';
import type { IntakeFields } from '../../../domain/intakeProfile';
import { formatEokApprox } from '../../../lib/money';
import { useSections } from '../../../store/analysis';
import { RuleBadge } from '../../listup/ComplexCard';
import { bandName } from '../../listup/listView';
import { APP_PATHS } from '../../copy';
import { COMPLEX_COPY as C } from '../complexCopy';
import { affordModel, useFundingCtx } from '../affordModel';
import SectionShell from './SectionShell';

export default function AffordSection({
  fields,
  row,
  bands,
  area,
  today: todayIso,
  landPermit,
  ruleStatus,
}: {
  fields: IntakeFields;
  row: MasterRow;
  bands: readonly string[];
  area: string | null;
  today: string;
  landPermit: Regulation | null;
  ruleStatus: 'verified' | 'unverified' | null;
}) {
  const sections = useSections();
  const ctx = useFundingCtx();
  const model = useMemo(() => (ctx ? affordModel(fields, sections, { ...ctx, products: ctx.products ?? [] }, row, bands, area, todayIso) : null), [ctx, fields, sections, row, bands, area, todayIso]);
  const confirmedCash = !!fields.cash_band?.confirmed;
  if (!confirmedCash || (ctx !== undefined && !model))
    return (
      <SectionShell id="afford" title={C.sec.afford}>
        <p className="text-sm" data-testid="afford-no-money">
          {C.affordNoMoney} ·{' '}
          <Link to={APP_PATHS.profile} className="inline-flex min-h-11 items-center text-primary-ink underline">
            {C.affordConfirm}
          </Link>
        </p>
      </SectionShell>
    );
  if (!model)
    return (
      <SectionShell id="afford" title={C.sec.afford}>
        <p className="text-sm text-ink-sub">{C.affordCalc}</p>
      </SectionShell>
    );
  const money = (v: number) => (v > 0 ? formatEokApprox(v) : C.noLoan);
  const range = (lo: number, hi: number, f: (v: number) => string) => (lo === hi ? f(lo) : `${f(lo)} ~ ${f(hi)}`);
  return (
    <SectionShell id="afford" title={C.sec.afford} source={C.sourceLine('이 앱 자금 모델(확인 전 규칙) · 금융감독원 금융상품 공시 · 한국은행 금리', todayIso)}>
      <p className="text-sm" data-testid="afford-lead">
        {C.affordLead}
        <RuleBadge verified={false} />
      </p>
      {ruleStatus && (
        <p className="rounded bg-warn-bg px-2 py-1 text-xs text-warn-text" data-testid="afford-land-permit">
          {C.landPermit}
          <RuleBadge verified={ruleStatus === 'verified'} />
          {landPermit?.sources[0] && (
            <a href={landPermit.sources[0].url} target="_blank" rel="noopener noreferrer" className="ml-1 underline">
              {C.ruleLink}
            </a>
          )}
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm" data-testid="afford-table">
          <thead>
            <tr className="text-left text-ink-sub">
              {/* 좁은 화면에서도 비교 결과가 먼저 보이게: 평형대 → 비교 → 필요한 내 돈 → 대출 → 가격 기준 */}
              <th scope="col">{C.affordCols.area}</th>
              <th scope="col">{C.affordCols.vs}</th>
              <th scope="col">{C.affordCols.need}</th>
              <th scope="col">{C.affordCols.loan}</th>
              <th scope="col">{C.affordCols.basis}</th>
            </tr>
          </thead>
          <tbody>
            {model.rows.map((r) => (
              <tr key={r.area} className={r.area === area ? 'font-semibold' : ''} data-testid="afford-row" data-band={r.area}>
                <th scope="row" className="text-left font-normal">
                  {bandName(r.area)}
                </th>
                {r.kind === 'unknown' ? (
                  <td colSpan={4} className="text-ink-sub">
                    {C.affordUnknown}
                  </td>
                ) : (
                  <>
                    <td data-testid="afford-verdict" data-verdict={r.verdict.kind}>
                      {r.verdict.kind === 'fit' ? C.affordFit : r.verdict.kind === 'short' ? C.affordShort(formatEokApprox(r.verdict.gapMan).replace(/^약 /, '')) : C.affordMixed}
                    </td>
                    <td data-testid="afford-need">{range(r.need.low, r.need.high, formatEokApprox)}</td>
                    <td data-testid="afford-loan">{range(r.loan.low, r.loan.high, money)}</td>
                    <td>{r.kind === 'estimate' ? C.basisEst(formatEokApprox(r.basisMan)) : C.basisTrades(formatEokApprox(r.basisMan))}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {area &&
        (model.mix ? (
          <div className="overflow-x-auto" data-testid="afford-mix">
            <table className="w-full text-sm">
              <caption className="text-left text-sm font-semibold">{C.mixTitle(bandName(area))}</caption>
              <thead>
                <tr className="text-left text-ink-sub">
                  <th scope="col">{C.mixCols.loan}</th>
                  <th scope="col">{C.mixCols.need}</th>
                  <th scope="col">{C.mixCols.monthly}</th>
                </tr>
              </thead>
              <tbody>
                {model.mix.map((x, i) => (
                  <tr key={`${x.loanMan}-${i}`}>
                    <td>{money(x.loanMan)}</td>
                    <td>{formatEokApprox(Math.max(0, x.needMan))}</td>
                    <td>{x.monthlyMan > 0 ? `월 ${formatEokApprox(x.monthlyMan)}` : C.noLoan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-ink-sub">{C.mixMissing}</p>
        ))}
    </SectionShell>
  );
}
