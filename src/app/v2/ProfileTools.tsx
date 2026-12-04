/**
 * DS10 S12-4(D570~D572) 조건 `/profile` 아래 접힌 도구(이 묶음은 `/profile`을 연 뒤 받음 — 화면 첫 묶음 밖).
 *  - 조건 링크 복사(옛 상단 바 '공유' · 링크 목적): 같은 네 칸 + 목적만, 돈 칸 없음(domain/linkIntake intakeToLinkEntries). 클립보드에만.
 *  - 바뀐 기록(옛 "조건 바뀐 기록"): store profileHistory 최근 5개 · 되돌리기(lib/intakeStore revertIntakeTo).
 *  - 돈 계산 더 보기(옛 S05~S09·[조건에 반영]): 살 수 있는 집값(목록과 같은 computeListupMoney) · 대출 상품 비교(금리 낮은 순 5개, 신청 단추 없음 — 원칙 5)
 *    · 대출 액수별 매달 갚는 돈(엔진 monthlyPayment, 금리 = 받은 시장 금리 자료). 개인 돈 값은 이 기기 화면에만 — 주소·기록·서버로 가지 않는다.
 *    목록은 이 구간을 바로 쓰므로 따로 "반영" 단계가 없다(옛 화면은 칸이 둘이라 반영 단추가 있었다).
 *  - 역 옛 기준 안내(옛 '역 5분·10분' → '역 가까움' 한 번): preferences.stationMigrated가 있을 때만, 닫으면 지움.
 */
import { useMemo, useState } from 'react';
import { conditionLinkUrl } from '../../domain/conditionLink';
import { intakeToLinkEntries } from '../../domain/linkIntake';
import type { IntakeFields } from '../../domain/intakeProfile';
import { useMortgageProducts } from '../../data/loadProducts';
import { useRates } from '../../data/loadRates';
import { listProducts } from '../../engine/products';
import { monthlyPayment, roundMonthly } from '../../engine/finance';
import { latestRate } from '../../engine/products';
import { plainTools as T } from '../../copy/plainTools';
import { revertIntakeTo } from '../../lib/intakeStore';
import { formatBudgetEdge, type ListupMoneyCalc } from '../../lib/listupMoney';
import { formatMan } from '../../lib/money';
import { useListupMoneyCalc } from '../../lib/useListupMoney';
import { useAnalysisStore } from '../../store/analysis';
import Button from '../../ui/Button';
import StatusBadge from '../../ui/StatusBadge';
import { LinkButton } from './parts';

/** 지금 조건 링크(돈 칸 없음 · 목적은 unset이 아니면) */
export function profileShareLink(origin: string, fields: IntakeFields, purpose: string): string {
  return conditionLinkUrl(origin, intakeToLinkEntries(fields), purpose === 'first_home' || purpose === 'move_up' || purpose === 'remote_investor' ? { purpose } : {});
}

/** 대출 액수별 매달 갚는 돈 표(대출 0 · 1/4 · 1/2 · 3/4 · 전부, 30년 원리금균등) — 금리는 연 %(4.66 = 4.66%) */
export function mixRows(loanMaxMan: number, ratePct: number): { loanMan: number; monthlyMan: number }[] {
  if (!(loanMaxMan > 0) || !(ratePct >= 0)) return [];
  return [0, 0.25, 0.5, 0.75, 1].map((k) => {
    const loanMan = Math.round((loanMaxMan * k) / 100) * 100;
    return { loanMan, monthlyMan: loanMan === 0 ? 0 : roundMonthly(monthlyPayment(loanMan, ratePct / 100, 360)) };
  });
}

/** 아래쪽 끝에서 빌리는 몫(최대 매입가 − 가진 돈 − 팔 집 돈) */
export const loanPartMan = (calc: ListupMoneyCalc): number => (calc.band.ok && calc.band.low.input.loan ? Math.max(0, calc.band.low.priceMan - calc.band.low.input.cashMan - calc.band.low.input.sellMan) : 0);

function MoneyBody({ fields }: { fields: IntakeFields }) {
  const calc = useListupMoneyCalc(fields);
  const mortgage = useMortgageProducts();
  const rates = useRates();
  // 은행마다 금리가 가장 낮은 상품 하나(같은 은행이 여러 줄로 보이지 않게)
  const products = useMemo(() => {
    if (mortgage.status !== 'ready') return [];
    const seen = new Set<string>();
    return listProducts(mortgage.data.products, { kind: 'mortgage', tier: 1 })
      .filter((p) => (seen.has(p.bank) ? false : (seen.add(p.bank), true)))
      .slice(0, 5);
  }, [mortgage]);
  const rate = rates.status === 'ready' ? latestRate(rates.data, 'loan.mortgage') : null;
  if (calc === undefined) return <p data-copy="card-line">{T.tools.moneyWait}</p>;
  if (!calc || !calc.band.ok) return <p data-copy="card-line">{T.tools.moneyNone}</p>;
  const rows = rate ? mixRows(loanPartMan(calc), rate.value) : [];
  return (
    <div className="v2p-money" data-testid="v2p-money">
      <p className="v2p-money__max" data-copy="card-line" data-testid="v2p-max-price">
        {T.tools.maxPrice} <span data-role="name">{`${formatBudgetEdge(calc.band.low.priceMan)}~${formatBudgetEdge(calc.band.high.priceMan)}`}</span>{' '}
        <StatusBadge kind="unknown">{T.tools.unverified}</StatusBadge>
      </p>
      <LinkButton to="/list" variant="glass" testId="v2p-use-in-list">
        {T.tools.useInList}
      </LinkButton>
      <p className="v2p-tools__note" data-copy="meta">
        {T.tools.useInListNote}
      </p>
      {products.length > 0 && (
        <>
          <h3 className="v2p-tools__h" data-copy="card-line">
            {T.tools.loans}
          </h3>
          <ul className="v2p-tools__list" data-testid="v2p-loans">
            {products.map((p) => (
              <li key={p.product_id} data-copy="fact-line">
                <span data-role="name">{p.bank}</span> {p.kind === 'mortgage' && p.rate_min !== null && p.rate_max !== null ? T.tools.loanRate(p.rate_min.toFixed(2), p.rate_max.toFixed(2)) : ''}
              </li>
            ))}
          </ul>
          <p className="v2p-tools__note" data-copy="meta">
            {T.tools.loansNote}
          </p>
        </>
      )}
      {rows.length > 0 && (
        <>
          <h3 className="v2p-tools__h" data-copy="card-line">
            {T.tools.mix}
          </h3>
          <table className="v2p-mix" data-testid="v2p-mix">
            <thead>
              <tr>
                <th scope="col">{T.tools.mixLoan}</th>
                <th scope="col">{T.tools.mixMonthly}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.loanMan}>
                  <td data-role="name">{formatMan(r.loanMan)}</td>
                  <td data-role="name">{formatMan(r.monthlyMan)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="v2p-tools__note" data-copy="meta">
            {T.tools.mixNote}
          </p>
        </>
      )}
    </div>
  );
}

export default function ProfileTools({ fields }: { fields: IntakeFields }) {
  const history = useAnalysisStore((s) => s.profileHistory);
  const purpose = useAnalysisStore((s) => s.purpose);
  const stationMigrated = useAnalysisStore((s) => s.preferences.stationMigrated === true);
  const [shared, setShared] = useState<string | null>(null);
  const [moneyOpen, setMoneyOpen] = useState(false);
  const share = async () => {
    try {
      await navigator.clipboard.writeText(profileShareLink(window.location.origin, fields, purpose));
      setShared(T.tools.shareDone);
    } catch {
      setShared(T.tools.shareFail);
    }
  };
  // S11 처음 보이는 글 절반 이하(보충 3 #7): 도구는 접힌 한 줄 "조건 도구" 안(역 안내만 밖 — 바뀐 사실이라 바로 보임)
  return (
    <div className="v2p-tools" data-testid="v2p-tools">
      {stationMigrated && (
        <p className="v2p-tools__notice" role="status" data-copy="card-line" data-testid="v2p-station-notice">
          {T.station.text}{' '}
          <button type="button" className="v2-link" onClick={() => useAnalysisStore.getState().setSection('preferences', { stationMigrated: undefined })}>
            {T.station.close}
          </button>
        </p>
      )}
      <details className="v2p-tools__fold v2p-tools__all" data-testid="v2p-tools-fold">
        <summary data-copy="card-line">{T.tools.title}</summary>
      <div className="v2p-tools__row">
        <Button variant="glass" size="sm" onClick={() => void share()} data-testid="v2p-share">
          {T.tools.share}
        </Button>
        {shared && (
          <span role="status" data-copy="meta" data-testid="v2p-share-note">
            {shared}
          </span>
        )}
      </div>
      <details className="v2p-tools__fold" data-testid="v2p-history">
        <summary data-copy="card-line">{T.tools.history}</summary>
        {history.length === 0 ? (
          <p data-copy="card-line">{T.tools.historyEmpty}</p>
        ) : (
          <ul className="v2p-tools__list">
            {history.slice(0, 5).map((h, i) => (
              <li key={`${h.updatedAt}-${i}`} data-copy="fact-line" data-testid={`v2p-history-${i}`}>
                <span data-role="name">{h.updatedAt.slice(0, 16).replace('T', ' ')}</span>{' '}
                <button type="button" className="v2-link" onClick={() => revertIntakeTo(i)} data-testid={`v2p-revert-${i}`}>
                  {T.tools.historyUndo}
                </button>
              </li>
            ))}
          </ul>
        )}
      </details>
      <details className="v2p-tools__fold" data-testid="v2p-money-fold" onToggle={(e) => setMoneyOpen((e.currentTarget as HTMLDetailsElement).open)}>
        <summary data-copy="card-line">{T.tools.money}</summary>
        {moneyOpen && <MoneyBody fields={fields} />}
      </details>
      </details>
    </div>
  );
}
