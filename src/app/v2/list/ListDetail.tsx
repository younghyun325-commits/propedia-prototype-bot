/**
 * DS6-1 새 단지 상세(시안 dash-D2-detail 스타일) — `/list?c=<url_id>&d=1`. 지연 묶음(`/list`를 연 뒤, 상세를 열 때만 받음 — D423).
 * 데스크톱: 왼쪽 유리 패널 내용이 목록 → 상세(위 고정 바 "← 목록" + 단지명). 모바일: 전체 높이 시트(손잡이를 내리면 닫힘 — 고른 단지 카드로).
 * 아래 고정 바: 확인 담기(담았으면 빼기) + 찜. 계산은 detailModel(엔진 결과 읽기만), 문구는 copy/plainDetail.
 * 숫자: 가격은 리스트 카드와 같은 글(새 가격 값 없음 — H-67), 거리는 직선거리, 규칙 숫자 없음(허가 규칙이 확인 전이면 '확인 전' 배지).
 */
import { useEffect, useId, useRef, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { plainDetail as D } from '../../../copy/plainDetail';
import { plain } from '../../../copy/plain';
import type { IntakeFields } from '../../../domain/intakeStored';
import Button from '../../../ui/Button';
import MoreRow from '../../../ui/MoreRow';
import StatusBadge from '../../../ui/StatusBadge';
import { SHEET_DRAG_PX } from '../../../ui/sheetRules';
import { builtYears, cardPrice, hasPermit, reasonText } from './listV2Model';
import { compareRows, permitRuleUnverified, summaryCounts, targetIds, type DetailTarget } from './detailModel';
import './listDetail.css';

export interface ListDetailProps {
  target: DetailTarget;
  fields: IntakeFields;
  /** 자료 기준일(YYYY-MM-DD — 단지 마스터) */
  today: string;
  desktop: boolean;
  checked: boolean;
  /** 담기가 5곳으로 찼고 이 단지는 아직 안 담음 */
  cartFull: boolean;
  onCart: () => void;
  faved: boolean;
  onFav: () => void;
  onClose: () => void;
}

const dot = (d: string) => d.replace(/-/g, '.');

export default function ListDetail({ target, fields, today, desktop, checked, cartFull, onCart, faved, onFav, onClose }: ListDetailProps) {
  const ids = targetIds(target);
  const row = target.kind === 'master' ? target.row : target.row;
  const rows = compareRows(target, fields);
  const { total, ok } = summaryCounts(rows);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const cmpId = useId();
  const startY = useRef<number | null>(null);
  // 열릴 때 제목으로(돌려주는 것은 부르는 쪽)
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [ids.cx_id]);

  const price = target.kind === 'item' ? cardPrice(target.item.priceBasis) : null;
  const years = builtYears(row, today);
  const station = row?.summary.station ?? null;
  const commuteCond = target.kind === 'item' ? target.item.conds.find((c) => c.id === 'commute') : undefined;
  const commuteMin = commuteCond && typeof commuteCond.value === 'number' ? commuteCond.value : null;
  const permit = hasPermit(row);
  const regExcluded = target.kind === 'excluded' && target.item.reasons.some((r) => r.code === 'REG');
  const addBlocked = !checked && cartFull;

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    startY.current = e.clientY;
  };
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    if (startY.current === null) return;
    const dy = e.clientY - startY.current;
    startY.current = null;
    if (dy >= SHEET_DRAG_PX) onClose();
  };

  return (
    <div className={`v2d ${desktop ? 'v2d--desk' : 'v2d--mob'}`} data-testid="v2-detail" data-cx={ids.cx_id} data-kind={target.kind} role={desktop ? undefined : 'dialog'} aria-modal={desktop ? undefined : true} aria-label={desktop ? undefined : ids.name}>
      {desktop ? (
        <div className="v2d-topbar">
          <button type="button" className="v2d-back" onClick={onClose} data-testid="v2d-back">
            {D.backToList}
          </button>
          <span className="v2d-topbar__name" data-role="name">
            {ids.name}
          </span>
        </div>
      ) : (
        <button type="button" className="v2d-handle" aria-label={D.sheetDown} onClick={onClose} onPointerDown={down} onPointerUp={up} data-testid="v2d-handle">
          <span className="v2d-handle__grip" aria-hidden="true" />
        </button>
      )}
      <div className="v2d-scroll">
        <header className="v2d-head">
          <h1 ref={titleRef} tabIndex={-1} className="v2d-title" data-role="name" data-testid="v2d-title">
            {ids.name}
          </h1>
          {row && (
            <p className="v2d-sub" data-copy="card-line">
              <span data-role="name">{row.dong_name}</span> · {ids.type === 'officetel' ? plain.profile.types.officetel : plain.profile.types.apartment}
            </p>
          )}
          <p className="v2d-summary" data-copy="desc" data-testid="v2d-summary">
            {total > 0 ? D.summary(total, ok) : D.summaryNone}
          </p>
        </header>

        {rows.length > 0 && (
          <section className="v2d-sec" aria-labelledby={cmpId}>
            <h2 id={cmpId} className="v2d-h2">
              {D.cmpTitle}
            </h2>
            <ul className="v2d-cmp" data-testid="v2d-cmp">
              {rows.map((r) => (
                <li key={r.key} className="v2d-cmp__row" data-key={r.key} data-state={r.state}>
                  <span className="v2d-cmp__name" data-copy="card-line">
                    {r.label ?? D.cmp[r.key as keyof typeof D.cmp]}
                  </span>
                  <StatusBadge kind={r.state} withMark>
                    {D.state[r.state]}
                  </StatusBadge>
                  {r.why && (
                    <span className="v2d-cmp__why" data-copy="card-line">
                      {r.why}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="v2d-sec" data-testid="v2d-price">
          <h2 className="v2d-h2">{D.priceTitle}</h2>
          {price ? (
            <p className="v2d-price" data-copy="card-line">
              {price}
            </p>
          ) : (
            <>
              <p className="v2d-price v2d-price--none" data-copy="card-line">
                {plain.common.priceUnknown}
              </p>
              {target.kind === 'item' && (
                <p className="v2d-note" data-copy="card-line">
                  {D.priceNone}
                </p>
              )}
            </>
          )}
        </section>

        <section className="v2d-sec v2d-more">
          <h2 className="v2d-h2">{D.moreTitle}</h2>
          {(permit || regExcluded) && (
            <div className="v2d-permit" data-testid="v2d-permit">
              <MoreRow status="no" title={plain.detail.more.regulation.title} bullets={[...plain.detail.more.regulation.bullets, ...(regExcluded ? [reasonText('REG')] : [])]} />
              {permitRuleUnverified(target) && (
                <span className="v2d-permit__badge" data-testid="v2d-unverified">
                  <StatusBadge kind="unknown">{D.permitBadge}</StatusBadge>
                </span>
              )}
            </div>
          )}
          <div data-testid="v2d-near">
            <MoreRow
              status={station ? 'ok' : 'unknown'}
              title={station ? D.station(station.name, station.dist_m) : D.stationNone}
              bullets={[D.near.straight, commuteMin !== null ? D.near.commute(commuteMin) : D.near.commuteNone]}
            />
          </div>
          <div data-testid="v2d-info">
            <MoreRow
              status={years !== null ? 'ok' : 'unknown'}
              title={years !== null ? D.info.built(years) : D.info.builtNone}
              bullets={[
                row?.households ? D.info.households(row.households) : D.info.householdsNone,
                row?.dong_count ? D.info.dongs(row.dong_count) : D.info.dongsNone,
              ]}
            />
          </div>
          <div data-testid="v2d-check">
            <MoreRow status="ok" title={D.checkTitle} bullets={D.checkBullets} />
          </div>
        </section>

        <footer className="v2d-foot">
          <p data-copy="card-line">{D.asOf(dot(today))}</p>
          <p data-copy="card-line">{D.sources}</p>
          <p data-copy="card-line">{D.reference}</p>
        </footer>
      </div>

      <div className="v2d-bar" data-testid="v2d-bar">
        {addBlocked && (
          <p className="v2d-bar__why" data-copy="card-line" id={`${cmpId}-full`}>
            {D.cartFullWhy}
          </p>
        )}
        {checked && (
          // DS7-1: 담은 상태면 요청 화면으로 가는 보조 링크
          <Link to="/check/new" className="v2d-bar__req" data-copy="card-line" data-testid="v2d-request">
            {D.cart.request} →
          </Link>
        )}
        <div className="v2d-bar__btns">
          <Button variant="primary" size="md" full onClick={onCart} disabled={addBlocked} aria-describedby={addBlocked ? `${cmpId}-full` : undefined} aria-pressed={checked} data-testid="v2d-cart">
            {checked ? D.cartRemove : D.cartAdd}
          </Button>
          <button type="button" className="v2d-heart" aria-pressed={faved} aria-label={faved ? D.heartOn : D.heartOff} onClick={onFav} data-testid="v2d-heart">
            <span aria-hidden="true">{faved ? '♥' : '♡'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
