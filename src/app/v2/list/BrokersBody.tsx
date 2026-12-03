/**
 * DS5-5 A(D503) 새 상세 "근처 중개사무소" 펼친 내용 — 펼칠 때만 받는 따로 묶음(brokers.json gzip 약 80KB도 이때 한 번만 받음).
 * 줄 = 사무소 이름 · 직선거리 · 전화 버튼(원문 번호, tel은 첫 번호). 대표자명 없음(D7), 가까운 순만(brokerBox).
 */
import { useEffect, useState } from 'react';
import type { z } from 'zod';
import { plainDetail as D } from '../../../copy/plainDetail';
import { plainZoning as Z } from '../../../copy/plainZoning';
import { createJsonLoader } from '../../../data/loadJson';
import type { BrokerLike } from '../../../engine/brokersNear';
import { BROKER_BOX_FIRST, brokerBoxRows, type BrokerBoxPlace, type BrokerBoxRow } from './brokerBox';

type BrokerRow = BrokerLike & { id: string; name: string; phone: string | null };
interface BrokersFile {
  brokers: BrokerRow[];
}
interface AdjFile {
  adjacency: Record<string, string[]>;
}
/** 모양 검사는 배열·객체만(형식 검사 묶음을 이 덩어리에 넣지 않으려고 — 같은 출처 정적 파일, 상세 사실 파일과 같은 기준) */
const shape = <T,>(ok: (v: Record<string, unknown>) => boolean) =>
  ({ safeParse: (v: unknown) => (v && typeof v === 'object' && ok(v as Record<string, unknown>) ? { success: true, data: v } : { success: false }) }) as unknown as z.ZodType<T>;
const brokersLoader = createJsonLoader<BrokersFile>('/data/gangnam/brokers.json', shape((v) => Array.isArray(v.brokers)), 'gangnam/brokers.json');
const adjLoader = createJsonLoader<AdjFile>('/data/gangnam/bjd-adjacency.json', shape((v) => !!v.adjacency && typeof v.adjacency === 'object'), 'gangnam/bjd-adjacency.json');

export default function BrokersBody({ row }: { row: BrokerBoxPlace }) {
  const [rows, setRows] = useState<BrokerBoxRow[] | null | 'fail'>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    let alive = true;
    Promise.all([brokersLoader.load(), adjLoader.load().catch(() => ({ adjacency: {} }))]).then(
      ([b, a]) => alive && setRows(brokerBoxRows(row, b.brokers, a.adjacency)),
      () => alive && setRows('fail'),
    );
    return () => {
      alive = false;
    };
  }, [row]);
  if (rows === null) return <p className="v2d-note" data-copy="meta">{D.brokers.loading}</p>;
  if (rows === 'fail') return <p className="v2d-note" data-copy="card-line" data-testid="v2d-brokers-fail">{D.brokers.fail}</p>;
  if (rows.length === 0) return <p className="v2d-note" data-copy="card-line" data-testid="v2d-brokers-none">{D.brokers.none}</p>;
  const shown = more ? rows : rows.slice(0, BROKER_BOX_FIRST);
  return (
    <div data-testid="v2d-brokers-body">
      <p className="v2d-note" data-copy="meta" data-testid="v2d-brokers-sort">
        {D.brokers.sort}
      </p>
      <ul className="v2d-facts" data-testid="v2d-brokers-list">
        {shown.map((b) => (
          <li key={b.id} className="v2d-fact v2d-broker" data-copy="fact-line" data-testid="v2d-broker-row">
            <span className="v2d-fact__label" data-role="name">
              {b.name}
            </span>
            <strong className="v2d-fact__value">{Z.dist(b.m)}</strong>
            {b.tel && (
              <a href={b.tel} className="v2d-broker__tel" aria-label={D.brokers.callLabel(b.name)} data-testid="v2d-broker-tel">
                {D.brokers.call}
              </a>
            )}
          </li>
        ))}
      </ul>
      {rows.length > BROKER_BOX_FIRST && (
        <button type="button" className="v2d-linkbtn" aria-expanded={more} onClick={() => setMore((v) => !v)} data-copy-role="disclosure" data-testid="v2d-brokers-more">
          {more ? Z.close : Z.more}
          <span aria-hidden="true">{more ? ' ⌃' : ' ⌄'}</span>
        </button>
      )}
    </div>
  );
}
