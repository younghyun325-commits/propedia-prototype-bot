/**
 * P18 D S15 중개사무소 찾기. 즐겨찾기 단지(필지)마다 접을 수 있는 묶음으로 근처 중개사무소 등록 정보를 보여 준다.
 * - 공식 공개 자료(서울 열린데이터광장 OA-23037)의 등록 정보만: 사무소명·등록번호·대표자·주소·전화·상태. 영업중만.
 * - 점수·평점·순위·추천 없음. 정렬은 하나(기본 "단지 안 먼저, 그다음 이름순" / 거리가 있으면 "거리순"), 이름을 화면에 적는다.
 * - [연락할 곳에 담기] → store contactPlan(이 브라우저에만). 하단 바 "연락할 곳 n곳 · 다음 · 통화 준비"(0곳이면 비활성).
 * - 전화는 tel: 링크(전화 앱을 연다). 대표자가 자료에 없으면 "등록 정보 확인"(서울부동산정보광장 조회 페이지, 검색어 없음).
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ScreenLayout, { LoadingNote } from './ScreenLayout';
import {
  BROKER_GROUP_LABEL,
  BROKER_SORT_LABEL,
  brokersNear,
  type BrokerSort,
} from '../../engine/brokersNear';
import { PHONE_MEMO_NOTE, phoneHasMemo, telHref, type Broker } from '../../data/brokers';
import { FAV_KIND_TEXT, type FavoritePlace } from '../../lib/contactPlaces';
import { useAnalysisStore } from '../../store/analysis';
import { getScreen, nextButtonLabel } from '../../screens';
import { usePrefetchScreen } from '../../components/usePrefetchScreen';
import { SEOUL_LAND_BROKER_URL, useContactData } from './contactData';

export const S15_SOURCE_NOTE = '등록 정보 기준이며 실제 영업 여부는 통화로 확인해 주세요';
export const S15_NO_DATA = '중개사무소 자료 준비 중';
export const S15_NO_BROKER = '같은 동에 등록된 중개사무소가 없어요';
export const S15_PAGE_SIZE = 10;
export const S15_ADD_LABEL = '연락할 곳에 담기';
export const S15_VERIFY_LABEL = '등록 정보 확인';
export const S15_EMPTY_FAV = '아직 별표한 단지가 없어요';
/** P19 A-2 자료 한계(행정처분 이력 없음). '서울부동산정보광장'은 링크(검색어 없이 페이지만) */
export const S15_SANCTION_NOTE_BEFORE = '행정처분 이력은 이 자료에 없어서 반영하지 못했어요. 영업정지 상태인 곳만 뺐어요. 처분 이력은 ';
export const S15_SANCTION_LINK_TEXT = '서울부동산정보광장';
export const S15_SANCTION_NOTE_AFTER = '에서 확인해 주세요.';

export function s15BarText(n: number): string {
  return `연락할 곳 ${n}곳`;
}

function BrokerRow({
  b,
  group,
  dist,
  complexKey,
}: {
  b: Broker;
  group: keyof typeof BROKER_GROUP_LABEL;
  dist: number | null;
  complexKey: string;
}) {
  const added = useAnalysisStore((s) =>
    s.contactPlan.some((c) => c.complexKey === complexKey && c.brokerId === b.id),
  );
  const toggle = useAnalysisStore((s) => s.toggleContact);
  const id = `add-${complexKey}-${b.id}`;
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-1 border-t border-border py-3 text-sm" data-testid="broker-row" data-id={b.id}>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-ink" data-testid="broker-name">
            {b.name || '(사무소명 없음)'}
          </span>
          {group === 'in_complex' && (
            <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary-ink" data-testid="chip-in-complex">
              단지 안
            </span>
          )}
          {group === 'adjacent' && (
            <span className="rounded-full bg-surface px-2 py-0.5 text-xs text-ink-muted">인접 동</span>
          )}
          {dist !== null && (
            <span className="text-xs text-ink-muted" data-testid="broker-dist">
              직선거리 {dist.toLocaleString('ko-KR')}m
            </span>
          )}
        </p>
        <p className="mt-0.5 text-ink-sub">
          {b.rep_name && <span data-testid="broker-rep">대표 {b.rep_name} · </span>}
          {b.phone && telHref(b.phone) ? (
            <a href={telHref(b.phone)!} className="text-primary-ink underline" data-testid="broker-tel">
              {b.phone}
            </a>
          ) : b.phone ? (
            <span>{b.phone}</span>
          ) : (
            <span className="text-ink-muted">전화 정보 없음</span>
          )}
        </p>
        {phoneHasMemo(b.phone) && (
          <p className="text-[11px] text-ink-muted" data-testid="broker-phone-memo">
            {PHONE_MEMO_NOTE}
          </p>
        )}
        <p className="text-xs text-ink-muted">
          {b.address || '주소 정보 없음'} · 등록번호 {b.reg_no}
        </p>
      </div>
      <div className="flex items-center gap-3">
        {!b.rep_name && (
          <a
            href={SEOUL_LAND_BROKER_URL}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            className="text-xs text-primary-ink underline"
            data-testid="broker-verify"
          >
            {S15_VERIFY_LABEL}
          </a>
        )}
        <label htmlFor={id} className="flex cursor-pointer items-center gap-1.5 text-xs">
          <input
            id={id}
            type="checkbox"
            checked={added}
            onChange={() => toggle(complexKey, b.id)}
            data-testid="broker-add"
          />
          {S15_ADD_LABEL}
        </label>
      </div>
    </li>
  );
}

function PlaceGroup({
  place,
  brokers,
  adjacency,
  includeAdjacent,
  sort,
  onIncludeAdjacent,
}: {
  place: FavoritePlace;
  brokers: readonly Broker[];
  adjacency: Record<string, string[]>;
  includeAdjacent: boolean;
  sort: BrokerSort;
  onIncludeAdjacent: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [limit, setLimit] = useState(S15_PAGE_SIZE);
  const r = useMemo(
    () => brokersNear(place, brokers, { includeAdjacent, adjacency, sort: sort === 'distance' ? 'distance' : 'in_complex_first' }),
    [place, brokers, includeAdjacent, adjacency, sort],
  );
  const shown = r.items.slice(0, limit);
  return (
    <section className="rounded-card border border-border bg-white" data-testid="broker-group" data-key={place.key}>
      <button
        type="button"
        className="flex w-full flex-wrap items-center gap-2 px-4 py-3 text-left"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="text-base font-semibold" data-testid="group-name">
          {place.name}
        </span>
        <span className="text-xs text-ink-muted">
          {FAV_KIND_TEXT[place.kind]} · {place.dongName ?? place.bjd_code}
          {place.bandLabel ? ` · ${place.bandLabel}` : ''}
        </span>
        <span className="ml-auto text-xs text-ink-sub" data-testid="group-counts">
          단지 안 {r.counts.in_complex} · 같은 동 {r.counts.same_dong}
          {includeAdjacent ? ` · 인접 동 ${r.counts.adjacent}` : ''}
        </span>
      </button>
      {open && (
        <div className="px-4 pb-3">
          {r.items.length === 0 ? (
            <div className="flex flex-wrap items-center gap-3 py-3 text-sm" data-testid="no-broker">
              <span className="text-ink-sub">{S15_NO_BROKER}</span>
              {!includeAdjacent && (
                <button
                  type="button"
                  onClick={onIncludeAdjacent}
                  className="rounded-control border border-border px-2 py-1 text-xs"
                  data-testid="include-adjacent-btn"
                >
                  인접 동 포함
                </button>
              )}
            </div>
          ) : (
            <>
              {sort === 'distance' && !r.distanceAvailable && (
                <p className="py-1 text-xs text-ink-muted">이 단지는 위치가 없어 이름순으로 보여 줘요</p>
              )}
              <ul>
                {shown.map((it) => (
                  <BrokerRow key={it.broker.id} b={it.broker} group={it.group} dist={it.dist_m} complexKey={place.key} />
                ))}
              </ul>
              {r.items.length > limit && (
                <button
                  type="button"
                  onClick={() => setLimit((l) => l + S15_PAGE_SIZE)}
                  className="mt-2 rounded-control border border-border px-3 py-1.5 text-xs"
                  data-testid="more"
                >
                  더 보기 ({r.items.length - limit}곳 더)
                </button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

export default function S15BrokersPage() {
  const d = useContactData();
  const contacts = useAnalysisStore((s) => s.contactPlan);
  const [sort, setSort] = useState<BrokerSort>('in_complex_first');
  const [includeAdjacent, setIncludeAdjacent] = useState(false);
  const next = getScreen('S16');
  const { attach: prefetchRef, onMouseEnter: prefetchHover, onFocus: prefetchFocus } = usePrefetchScreen<HTMLAnchorElement>(contacts.length ? 'S16' : undefined);
  const file = d.brokersFile;
  const noData = d.ready && (!file || file.status !== 'ok');
  const anyDistance = d.places.some((p) => p.lat !== null);

  return (
    <ScreenLayout id="S15">
      <div className="mb-4 space-y-2 rounded-card border border-border bg-surface px-4 py-3 text-sm" data-testid="s15-head">
        <p data-testid="s15-source">
          출처: {file?.source?.title ?? '서울시 부동산 중개업소 정보(서울 열린데이터광장)'}
          {file?.source_as_of ? ` · 기준일 ${file.source_as_of}` : ''}
          {file?.terms ? ` · ${file.terms}` : ''}
        </p>
        <p className="text-ink-sub">{S15_SOURCE_NOTE}</p>
        <p className="text-ink-sub" data-testid="s15-sanction-note">
          {S15_SANCTION_NOTE_BEFORE}
          <a
            href={SEOUL_LAND_BROKER_URL}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            className="text-primary-ink underline"
            data-testid="s15-sanction-link"
          >
            {S15_SANCTION_LINK_TEXT}
          </a>
          {S15_SANCTION_NOTE_AFTER}
        </p>
        {file?.status === 'ok' && (
          <p className="text-xs text-ink-muted" data-testid="s15-excluded">
            영업 중인 곳만 보여 줘요(강남구 {file.counts.kept.toLocaleString('ko-KR')}곳, 휴업·업무정지 등{' '}
            {file.excluded.not_open}곳 제외)
          </p>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs">
            정렬
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as BrokerSort)}
              className="rounded-control border border-border bg-white px-2 py-1"
              data-testid="s15-sort"
            >
              <option value="in_complex_first">{BROKER_SORT_LABEL.in_complex_first}</option>
              {anyDistance && <option value="distance">{BROKER_SORT_LABEL.distance}</option>}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              role="switch"
              aria-checked={includeAdjacent}
              checked={includeAdjacent}
              onChange={(e) => setIncludeAdjacent(e.target.checked)}
              data-testid="s15-adjacent"
            />
            인접 동 포함
          </label>
        </div>
      </div>

      {!d.ready ? (
        <LoadingNote error={d.error} />
      ) : noData ? (
        <section className="rounded-card border border-dashed border-border bg-surface px-4 py-8 text-center" data-testid="s15-no-data">
          <p className="text-base font-medium text-ink-sub">{S15_NO_DATA}</p>
          <a
            href={SEOUL_LAND_BROKER_URL}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            className="mt-2 inline-block text-sm text-primary-ink underline"
          >
            서울부동산정보광장 중개업소 조회
          </a>
        </section>
      ) : d.places.length === 0 ? (
        <section className="rounded-card border border-dashed border-border bg-surface px-4 py-8 text-center" data-testid="s15-empty-fav">
          <p className="text-base font-medium text-ink-sub">{S15_EMPTY_FAV}</p>
          <Link to={getScreen('S13').path} className="mt-2 inline-block text-sm text-primary-ink underline">
            지도로 가기
          </Link>
        </section>
      ) : (
        <div className="space-y-3" data-testid="s15-groups">
          {d.places.map((p) => (
            <PlaceGroup
              key={p.key}
              place={p}
              brokers={d.brokers}
              adjacency={d.adjacency}
              includeAdjacent={includeAdjacent}
              sort={sort}
              onIncludeAdjacent={() => setIncludeAdjacent(true)}
            />
          ))}
        </div>
      )}

      <div className="sticky bottom-0 mt-6 flex items-center justify-end gap-3 border-t border-border bg-white py-3" data-testid="s15-bar">
        <span className="text-sm text-ink-sub" data-testid="s15-count">
          {s15BarText(contacts.length)}
        </span>
        {contacts.length === 0 ? (
          <>
            <span className="text-xs text-ink-muted">연락할 곳을 하나 이상 담아 주세요</span>
            <button type="button" disabled aria-disabled="true" data-testid="s15-next" className="rounded-control bg-border px-4 py-2 text-sm font-semibold text-ink-muted">
              {nextButtonLabel(next)}
            </button>
          </>
        ) : (
          <Link to={next.path} ref={prefetchRef} onMouseEnter={prefetchHover} onFocus={prefetchFocus} data-testid="s15-next" className="rounded-control bg-primary px-4 py-2 text-sm font-semibold text-white">
            {nextButtonLabel(next)}
          </Link>
        )}
      </div>
    </ScreenLayout>
  );
}
