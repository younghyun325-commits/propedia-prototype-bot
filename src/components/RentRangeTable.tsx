import { Fragment, useState } from 'react';
import NumMark from './NumMark';
import type { RentRangeRow, RentRangesFile } from '../data/rentRanges';
import { anyBandLabel, type AssetType } from '../engine/areaBand';
import {
  ASSET_LABEL,
  RANGE_BASIS_TEXT,
  RANGE_MIDDLE_NOTE,
  RANGE_THIN_TEXT,
  depositBinLabel,
  dongRangeRows,
  quartileCell,
} from '../lib/rentRangeView';
import { formatManShort } from '../lib/money';
import TermText from './TermText';

function Q({ q }: { q: RentRangeRow['jeonse']['deposit'] }) {
  const c = quartileCell(q);
  if (!c)
    return (
      <span className="text-xs text-ink-muted" data-testid="range-thin">
        {RANGE_THIN_TEXT}
      </span>
    );
  return (
    <>
      <span className="font-medium">{c.median}</span>
      <span className="block text-xs text-ink-muted">보통 {c.range}</span>
    </>
  );
}

/** 한 유형의 평형대 × (전세·월세 보증금·월세) 표. 월세 칸을 누르면 보증금 구간별 월세 중앙값을 펼친다 */
function OneType({ rows, asset, bjd }: { rows: RentRangeRow[]; asset: AssetType; bjd?: string | null }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="overflow-x-auto" data-testid={`rent-range-${asset}`}>
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="text-xs text-ink-muted">
          <tr>
            <th className="px-2 py-1.5 font-normal">
              <TermText text={asset === 'officetel' ? '면적 구간' : '평형대'} />
            </th>
            <th className="px-2 py-1.5 font-normal">
              <TermText text="전세 보증금" />
            </th>
            <th className="px-2 py-1.5 text-right font-normal">전세 건수</th>
            <th className="px-2 py-1.5 font-normal">월세 보증금</th>
            <th className="px-2 py-1.5 font-normal">월세</th>
            <th className="px-2 py-1.5 text-right font-normal">월세 건수</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const k = `${asset}-${r.band}`;
            const canOpen = r.wolse.n > 0;
            return (
              <Fragment key={k}>
                <tr className="border-t border-border align-top" data-testid="rent-range-row">
                  <td className="px-2 py-1.5">{anyBandLabel(r.band as never)}</td>
                  <td className="px-2 py-1.5">
                    <Q q={r.jeonse.deposit} />
                  </td>
                  <td className="px-2 py-1.5 text-right">{r.jeonse.n.toLocaleString('ko-KR')}</td>
                  <td className="px-2 py-1.5">
                    <Q q={r.wolse.deposit} />
                  </td>
                  <td className="px-2 py-1.5">
                    {canOpen ? (
                      <button
                        type="button"
                        aria-expanded={open === k}
                        onClick={() => setOpen((x) => (x === k ? null : k))}
                        className="text-left underline decoration-dotted"
                        data-testid="wolse-cell"
                      >
                        <Q q={r.wolse.rent} />
                      </button>
                    ) : (
                      <Q q={r.wolse.rent} />
                    )}
                  </td>
                  <td className="px-2 py-1.5 text-right">
                    {r.wolse.n.toLocaleString('ko-KR')}
                    {bjd && <NumMark kind="wolse-range" k={`${bjd}|${asset}|${r.band}`} lo={r.wolse.rent.p25} hi={r.wolse.rent.p75} />}
                  </td>
                </tr>
                {open === k && (
                  <tr>
                    <td colSpan={6} className="bg-white px-2 py-2">
                      <p className="mb-1 text-xs text-ink-sub">
                        보증금 구간별 월세 중앙값({anyBandLabel(r.band as never)})
                      </p>
                      <table className="text-sm" data-testid="deposit-bins">
                        <tbody>
                          {r.wolse.by_deposit.map((b) => (
                            <tr key={b.bin}>
                              <td className="pr-4 text-ink-muted">{depositBinLabel(b.bin)}</td>
                              <td className="pr-4">
                                {b.rent_median === null ? (
                                  <span className="text-xs text-ink-muted">{RANGE_THIN_TEXT}</span>
                                ) : (
                                  formatManShort(b.rent_median)
                                )}
                              </td>
                              <td className="text-right text-xs text-ink-muted">{b.n}건</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** P12 B-3 이 동(bjd null이면 자치구 합계) 전월세 범위. 유형이 둘이면 유형별로 나눠 보여 준다 */
export default function RentRangeTable({
  file,
  bjd,
  assetTypes,
  title = '이 동 전월세 범위',
  headingLevel = 4,
}: {
  file: RentRangesFile | null;
  bjd: string | null;
  assetTypes: readonly AssetType[];
  title?: string;
  /** P20 C-3 놓이는 자리의 제목 단계에 맞춘다(기본 h4, S13 패널은 h3) */
  headingLevel?: 3 | 4;
}) {
  const H = headingLevel === 3 ? 'h3' : 'h4';
  return (
    <section data-testid="dong-rent-ranges">
      <H className="text-sm font-semibold text-ink">
        <TermText text={title} />
      </H>
      <p className="text-xs text-ink-muted" data-testid="rent-range-basis">
        <TermText text={RANGE_BASIS_TEXT} />
        {file ? ` · ${file.period.from}~${file.period.to}` : ''}. <TermText text={RANGE_MIDDLE_NOTE} />. 거래 5건
        미만은 ‘{RANGE_THIN_TEXT}’로 보여 줘요. <TermText text="월세 칸을 누르면 보증금 구간별 월세를 볼 수 있어요." />
      </p>
      {!file ? (
        <p className="mt-1 text-sm text-ink-muted">전월세 범위 자료 없음</p>
      ) : (
        <div className="mt-2 space-y-3">
          {assetTypes.map((t) => (
            <div key={t}>
              {assetTypes.length > 1 && (
                <p className="text-xs font-medium text-ink-sub">{ASSET_LABEL[t]}</p>
              )}
              <OneType rows={dongRangeRows(file, bjd, t)} asset={t} bjd={bjd} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
