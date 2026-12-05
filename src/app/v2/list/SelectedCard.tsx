/**
 * 고른 단지 카드(데스크톱 팝오버 · 모바일 아래 카드) — DS14-C(D640)에서 ListV2.tsx 안에서 이 파일로 옮겨 단지를 고를 때 받는다(`/list` 첫 묶음을 늘리지 않으려고, 내용은 그대로).
 */
import { useContext } from 'react';
import { toFitColor } from '../../../engine/listup/color';
import { plainList as L, type LensPurpose } from '../../../copy/plainList';
import type { ListupItem } from '../../../engine/listup/types';
import type { MasterRow } from '../../../data/complexMaster';
import Button from '../../../ui/Button';
import GlassCard from '../../../ui/GlassCard';
import MoreRow from '../../../ui/MoreRow';
import { rowPyeongText } from './rowPyeong';
import { FitMoneyContext } from './fitMapModel';
import { cardTags, condLines, hasPermit, lensLines, matchOf, redevBadgeText, whyBullets, type LensOrder } from './listV2Model';
import PriceCard from './PriceCard';
import { priceView } from './priceView';
import { estTextOf, useEstCard } from './useEstCard';

export default function SelectedCard({
  item,
  row,
  today,
  lens,
  order,
  regOn,
  checked,
  onCheck,
  onDetail,
}: {
  item: ListupItem;
  row: MasterRow | undefined;
  today: string;
  lens: LensPurpose;
  order: LensOrder;
  regOn: boolean;
  checked: boolean;
  onCheck: () => void;
  onDetail: () => void;
}) {
  const lines = lensLines(item, row, lens, order);
  const fitMoney = useContext(FitMoneyContext);
  const m = matchOf(item);
  const some = m.total > 0 && m.met < m.total;
  const est = useEstCard();
  const pv = priceView(row, item.fitAreas);
  void today;
  return (
    <GlassCard pad="sm" className="v2l-sel" data-testid="v2l-selected-card" data-cx={item.cx_id}>
      <PriceCard name={item.name} price={pv} match={m} matchDetail={condLines(item).join('\n')} tags={cardTags(item, row)} badge={redevBadgeText(row)} color={toFitColor(item, fitMoney)} area={rowPyeongText(row)} est={estTextOf(est, item.cx_id, pv.trade?.band, item.fitAreas)} />
      {regOn && hasPermit(row) && (
        <div data-testid="v2l-reg">
          <MoreRow status="no" title={L.regBadge} bullets={L.more.reg} />
        </div>
      )}
      {(lines.good || lines.bad) && (
        <div className="v2l-lens-lines" data-testid="v2l-lens-lines" data-lens={lens}>
          {lines.good && <p data-copy="card-line">👍 {lines.good}</p>}
          {lines.bad && <p data-copy="card-line">⚠️ {lines.bad}</p>}
        </div>
      )}
      {(some || item.unknownCount > 0) && (
        <div data-testid="v2l-why">
          <MoreRow status="unknown" title={some ? m.text : L.unknownCount(item.unknownCount)} bullets={whyBullets(item)} />
        </div>
      )}
      <div className="v2l-sel__btns">
        <Button variant="glass" size="sm" onClick={onCheck} aria-pressed={checked} data-testid="v2l-cart-toggle">
          {checked ? L.cartAdded : L.cartAdd}
        </Button>
        <Button variant="primary" size="sm" onClick={onDetail} data-testid="v2l-detail">
          {L.detail}
        </Button>
      </div>
    </GlassCard>
  );
}
