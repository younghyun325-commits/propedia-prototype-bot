import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { RatesFileSchema } from '../src/data/types';
import {
  HISTORY_MONTHS,
  buildRatesFile,
  checkAnchors,
  checkRows,
  compareAnchors,
  parseEcosSearch,
  validateRatesFile,
  validateSeriesConfig,
  isRateSeries,
  type ConfirmedSeries,
  type EcosRow,
} from '../scripts/ecos';
import { loadAnchors, monthRange } from '../scripts/fetch-rates';

const FIX = path.resolve(__dirname, 'fixtures/ecos');
const search = JSON.parse(fs.readFileSync(path.join(FIX, 'sample-search.json'), 'utf8')) as Record<
  string,
  unknown
>;
const sampleSeries = (
  JSON.parse(fs.readFileSync(path.join(FIX, 'sample-series.json'), 'utf8')) as {
    series: ConfirmedSeries[];
  }
).series;
const anchors = loadAnchors();

function buildFromFixture() {
  const rows = new Map<string, EcosRow[]>();
  for (const s of sampleSeries) rows.set(s.key, parseEcosSearch(search[s.key], s.key));
  return buildRatesFile(sampleSeries, rows, '2026-11-14T00:00:00.000Z');
}

describe('ECOS 픽스처 → rates.json', () => {
  it('zod를 통과하고 최근 36개월, YYYY-MM, latest = 마지막 값', () => {
    const f = buildFromFixture();
    expect(RatesFileSchema.safeParse(f).success).toBe(true);
    expect(f.source.title).toBe('한국은행 경제통계시스템(ECOS) 금융기관 가중평균금리');
    for (const s of f.series) {
      expect(s.history).toHaveLength(HISTORY_MONTHS);
      expect(s.unit).toBe('%');
      expect(s.history.every((h) => /^\d{4}-\d{2}$/.test(h.month))).toBe(true);
      expect(s.latest).toEqual(s.history[s.history.length - 1]);
    }
    expect(f.series.find((s) => s.key === 'loan.mortgage')?.latest).toEqual({
      month: '2026-09',
      value: 4.88,
    });
  });

  it('값을 바꾸지 않는다("4.40" → 4.4)', () => {
    const f = buildFromFixture();
    const p = f.series
      .find((s) => s.key === 'loan.total')
      ?.history.find((h) => h.month === '2026-08');
    expect(p?.value).toBe(4.4);
  });

  it('validateRatesFile 통과(필수 key + 발표치)', () => {
    expect(validateRatesFile(buildFromFixture(), anchors)).toEqual([]);
  });
});

describe('ECOS 발표치 대조', () => {
  it('픽스처 값이 anchors와 모두 같다', () => {
    const checks = compareAnchors(buildFromFixture(), anchors);
    expect(checks).toHaveLength(5);
    expect(checks.every((c) => c.ok)).toBe(true);
  });

  it('하나를 일부러 바꾸면 실패한다', () => {
    const f = buildFromFixture();
    const s = f.series.find((x) => x.key === 'loan.credit')!;
    s.history = s.history.map((h) => (h.month === '2026-08' ? { ...h, value: 6.34 } : h));
    const errors = checkAnchors(f, anchors);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('2026-08 일반신용대출');
    expect(errors[0]).toContain('발표치 6.33 / 받은 값 6.34');
  });

  it('대조 월이 시계열에 없으면 실패한다', () => {
    const f = buildFromFixture();
    const s = f.series.find((x) => x.key === 'savings.total')!;
    s.history = s.history.filter((h) => h.month !== '2026-08');
    expect(checkAnchors(f, anchors)[0]).toContain('값이 시계열에 없어요');
  });
});

describe('ECOS 설정·응답 확인', () => {
  it('ecos-series.yaml은 discover로 확인한 코드(신규취급액 표 121Y002·121Y006)로 통과한다', () => {
    const raw = parseYaml(
      fs.readFileSync(path.resolve(__dirname, '../data-src/ecos-series.yaml'), 'utf8'),
    );
    const r = validateSeriesConfig(raw);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(
        r.series
          .filter(isRateSeries)
          .map((s) => [s.key, s.stat_code, s.item_code, s.ecos_item_name]),
      ).toEqual([
        ['deposit.term', '121Y002', 'BEABAA2113', '정기예금(1~2년 미만) 2)'],
        ['savings.total', '121Y002', 'BEABAA2', '저축성수신'],
        ['loan.total', '121Y006', 'BECBLA01', '대출평균 1)'],
        ['loan.mortgage', '121Y006', 'BECBLA0302', '주택담보대출'],
        ['loan.mortgage.fixed', '121Y006', 'BECBLA030201', '고정형 주택담보대출 3)'],
        ['loan.mortgage.variable', '121Y006', 'BECBLA030202', '변동형 주택담보대출 3)'],
        ['loan.credit', '121Y006', 'BECBLA03051', '일반신용대출 2)'],
      ]);
    }
  });

  it('코드가 비어 있는 행이 있으면 실패한다(추측해서 채우지 않음)', () => {
    const raw = sampleSeries.map((s, i) => (i === 0 ? { ...s, stat_code: null } : s));
    const r = validateSeriesConfig(raw);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join('\n')).toContain('통계 코드가 아직 확정되지 않았어요');
  });

  it('픽스처 설정은 통과한다', () => {
    expect(validateSeriesConfig(sampleSeries).ok).toBe(true);
  });

  it('응답 항목명이 설정과 다르면 실패한다', () => {
    const cfg = sampleSeries.find((s) => s.key === 'loan.mortgage')!;
    const rows = parseEcosSearch(search['loan.mortgage'], 'x');
    expect(checkRows(cfg, rows)).toEqual([]);
    expect(checkRows({ ...cfg, ecos_item_name: '주택담보대출(다른 항목)' }, rows)[0]).toContain(
      'ECOS 항목명이 설정과 달라요',
    );
    expect(checkRows({ ...cfg, item_code: 'ZZ' }, rows)[0]).toContain('응답 코드');
  });

  it('ECOS 오류 응답은 한국어 오류', () => {
    expect(() =>
      parseEcosSearch(
        { RESULT: { CODE: 'INFO-200', MESSAGE: '해당하는 데이터가 없습니다.' } },
        'x',
      ),
    ).toThrow('ECOS 오류 INFO-200');
  });

  it('monthRange', () => {
    expect(monthRange(new Date('2026-11-14T00:00:00Z'), 40)).toEqual({
      start: '202307',
      end: '202611',
    });
  });
});
