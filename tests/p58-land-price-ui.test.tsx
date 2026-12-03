/**
 * P58 3-5 단지 카드 '공시지가 추이': 접힌 머리(제목 + H-60 확인 전 배지, 자료 요청 0) → 펼치면 한 번 받음 → 최근 값·기준일·그래프·표·전년 대비 숫자·
 * 고정 문장·출처(기관·이용 조건·받은 날·원문 링크). 자료 없음은 "자료 없음"(0 아님), 필지 여러 개면 안내, 못 받으면 "자료를 불러오지 못했어요" + 다시 시도.
 * 평 단위·시세 비교·해석하는 말·금지어 없음.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import LandPriceSection from '../src/components/landPrice/LandPriceSection';
import LandPriceBody from '../src/components/landPrice/LandPriceBody';
import { landPriceLoader } from '../src/data/loadLandPrice';
import { LAND_PRICE_URL } from '../src/data/landPrice';
import { LAND_PRICE_COPY, baseDateText, changePct, changeText } from '../src/lib/landPriceCopy';
import { forbiddenIn } from '../src/lib/wording';
import { failing, installFetch, requested } from './helpers/smokeHarness';

const EUNMA = 'kapt:A13583507';
const MULTI = 'kapt:A10023825';
const OFFICETEL = 'OF-1168010100-d08011ce';
const NO_REP = 'kapt:A10023132';
const NO_DATA = 'OF-1168011300-3c9535e8';

beforeEach(() => {
  installFetch();
  landPriceLoader.reset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P58 보기 도우미', () => {
  it('기준일 글·전년 대비(숫자만, 빠진 해는 —)', () => {
    expect(baseDateText('2026-01-01')).toBe('2026년 1월 1일 기준');
    expect(baseDateText('2018-07-01')).toBe('2018년 7월 1일 기준');
    const p = (year: number, v: number) => ({ year, price_per_m2: v, base_date: `${year}-01-01` });
    expect(changeText(changePct(p(2025, 23030000), p(2026, 24420000)))).toBe('+6.0%');
    expect(changeText(changePct(p(2025, 100), p(2026, 99)))).toBe('−1.0%');
    expect(changeText(changePct(p(2024, 100), p(2026, 99)))).toBe('—');
    expect(changeText(changePct(undefined, p(2026, 99)))).toBe('—');
  });
});

describe('P58 단지 카드 섹션', () => {
  it('접힌 머리: 제목(P63-2d H-60 일괄 승인 — 확인 전 배지 없음), 자료를 받지 않음 → 펼치면 한 번만', async () => {
    render(<LandPriceSection complexId={EUNMA} officetel={false} />);
    expect(screen.getByText(LAND_PRICE_COPY.title)).toBeInTheDocument();
    expect(screen.queryByTestId('land-price-unverified')).toBeNull();
    expect(requested.filter((u) => u.includes('complex-land-price'))).toEqual([]);
    fireEvent.click(screen.getByTestId('dash-sec-landprice-head'));
    await waitFor(() => expect(screen.getByTestId('land-price-body')).toBeInTheDocument());
    expect(requested.filter((u) => u.includes('complex-land-price'))).toEqual([LAND_PRICE_URL]);
  });

  it('은마: 최근 값·기준일·그래프·표(1990~2026)·고정 문장·아파트 주의·출처', async () => {
    render(<LandPriceBody complexId={EUNMA} officetel={false} />);
    await waitFor(() => expect(screen.getByTestId('land-price-body')).toBeInTheDocument());
    expect(screen.getByTestId('land-price-latest').textContent).toBe('최근 값 24,420,000원/㎡ (2026년 1월 1일 기준)');
    expect(screen.getByTestId('land-price-chart').querySelector('svg')!.getAttribute('role')).toBe('img');
    const rows = screen.getAllByTestId('land-price-row');
    expect(rows).toHaveLength(37); // 고정 의도: 공시지가 한 번 받은 연도 수(1990~2026, H-60) 회귀 값 — HARDCODED_COUNTS.md §6
    expect(rows[0]!.textContent).toBe('202624,420,000+6.0%');
    expect(rows.at(-1)!.textContent).toMatch(/^1990[\d,]+—$/);
    expect(screen.getByTestId('land-price-fixed').textContent).toBe(LAND_PRICE_COPY.fixed);
    expect(screen.getByText(LAND_PRICE_COPY.wholeLand)).toBeInTheDocument();
    expect(screen.queryByTestId('land-price-multi')).toBeNull();
    expect(screen.queryByTestId('land-price-ended')).toBeNull();
    const src = screen.getByTestId('land-price-source');
    expect(src.textContent).toContain('OA-1180');
    expect(src.textContent).toContain('이용허락범위 제한 없음');
    expect(src.textContent).toContain('받은 날 2026-11-27');
    const a = screen.getByTestId('land-price-source-link');
    expect(a.getAttribute('href')).toBe('https://data.seoul.go.kr/dataList/OA-1180/S/1/datasetView.do');
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    const text = screen.getByTestId('land-price-body').textContent!;
    expect(text).not.toMatch(/평당|원\/평|[0-9]평|시세|저평가|급등|크게/);
    expect(forbiddenIn(text)).toEqual([]);
  });

  it('필지가 여러 개면 안내 한 줄(대표 필지 값, 평균 없음) · 오피스텔은 아파트 주의 없음', async () => {
    render(<LandPriceBody complexId={MULTI} officetel={false} />);
    await waitFor(() => expect(screen.getByTestId('land-price-multi').textContent).toBe(LAND_PRICE_COPY.multi));
    // D217 대표 필지 자료가 2022년에 끝남 → 사실 한 줄(다른 필지로 바꾸지 않음)
    expect(screen.getByTestId('land-price-latest').textContent).toContain('2022년 1월 1일 기준');
    expect(screen.getByTestId('land-price-ended').textContent).toBe('이 필지 번호의 자료는 2022년까지예요. 그 뒤 해 파일에는 이 필지 번호가 없어요.');
    cleanup();
    render(<LandPriceBody complexId={OFFICETEL} officetel />);
    await waitFor(() => expect(screen.getByTestId('land-price-latest')).toBeInTheDocument());
    expect(screen.queryByText(LAND_PRICE_COPY.wholeLand)).toBeNull();
  });

  it('자료 없음: 대표 지번 없음·값 없음 모두 "자료 없음"(0이 아님), 출처는 그대로', async () => {
    for (const [id, line] of [
      [NO_REP, LAND_PRICE_COPY.noRepLine],
      [NO_DATA, LAND_PRICE_COPY.noDataLine],
    ] as const) {
      render(<LandPriceBody complexId={id} officetel={false} />);
      await waitFor(() => expect(screen.getByTestId('land-price-empty').textContent).toBe(`자료 없음 · ${line}`));
      expect(screen.queryByTestId('land-price-row')).toBeNull();
      expect(screen.getByTestId('land-price-body').textContent).not.toMatch(/(^|[^\d,])0원/);
      expect(screen.getByTestId('land-price-source')).toBeInTheDocument();
      cleanup();
    }
  });

  it('못 받으면 "자료를 불러오지 못했어요" + 다시 시도(오류·0을 보이지 않음)', async () => {
    failing.set(LAND_PRICE_URL, '404');
    render(<LandPriceBody complexId={EUNMA} officetel={false} />);
    await waitFor(() => expect(screen.getByTestId('land-price-error').textContent).toContain('자료를 불러오지 못했어요'));
    failing.clear();
    fireEvent.click(screen.getByTestId('land-price-retry'));
    await waitFor(() => expect(screen.getByTestId('land-price-latest')).toBeInTheDocument());
  });
});
