/**
 * DS14-C C4-1 추정가 상자(작은 지연 부품 — 공시가격 탭이 늦게 부름, 실거래가 탭 묶음에는 넣지 않음).
 * 고른 칩에 최근 3개월 거래가 없을 때만(파일에 그 칩이 있을 때만) 크게 "추정 25억대" + 11px "최근 3개월 거래가 없어서 추정했어요 · 자세히 ⌄".
 * 자세히 = 범위 · 방법 이름과 값 · 기준 자료 날짜 · 차이 경고. 방법 부족·차이 큼이면 가격 '확인 불가 ?' + 까닭 한 줄. 값은 미리 계산한 파일 그대로(다시 계산하지 않음).
 */
import { useEffect, useState } from 'react';
import { wonFull } from './priceView';
import { EST_COPY as T, type EstFile } from './estModel';
import { loadEstFile } from './estLoad';

export default function EstBox({ cx, band }: { cx: string; band: string | null }) {
  const [file, setFile] = useState<EstFile | null>(null);
  useEffect(() => {
    let alive = true;
    void loadEstFile().then((f) => alive && setFile(f));
    return () => {
      alive = false;
    };
  }, []);
  const e = band ? file?.complexes[cx]?.[band] : undefined;
  if (!file || !e) return null;
  if ('none' in e)
    return (
      <div className="v2s-est" data-testid="v2s-est" data-none={e.none}>
        <p className="v2s-sum__main" data-copy="card-line">
          {T.unknownPrice}
        </p>
        <p className="v2s-sum__meta" data-copy="meta">
          {e.none === 'few' ? T.few : T.spread}
        </p>
      </div>
    );
  return (
    <div className="v2s-est" data-testid="v2s-est">
      <p className="v2s-sum__main" data-copy="card-line">
        <strong data-testid="v2s-est-value">{T.big(e.v)}</strong>
      </p>
      <details className="v2s-est__more">
        <summary className="v2s-sum__meta" data-copy-role="disclosure">
          {T.why} · {T.more} ⌄
        </summary>
        {/* 자세히 안 정보 상자(범위·방법별 값·기준 날짜) — 개조식 3줄 더보기가 아니라 상자(D591 data-more-kind="box"와 같음, D638) */}
        <ul data-more="body" data-more-kind="box" data-testid="v2s-est-more">
          <li>{T.range(wonFull(e.lo), wonFull(e.hi))}</li>
          {e.m.map((m) => (
            <li key={m.id}>{T.method(file.method_names[m.id], wonFull(m.v))}</li>
          ))}
          <li>{T.count(e.m.length)}</li>
          <li>{T.basis(file.as_of.apt, file.basis.pub_year)}</li>
        </ul>
      </details>
      {e.warn && (
        <p className="v2s-sum__meta" data-copy="meta" data-testid="v2s-est-warn">
          {T.warn}
        </p>
      )}
    </div>
  );
}
