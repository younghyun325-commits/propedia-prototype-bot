/**
 * P44R D104 K-apt 세대 구성 맞춰 보기(순수): kaptBucketOf 경계(60·85·135는 아래 칸), kaptCheck 네 상태와 까닭(가)(나),
 * 같은 최대 칸이 둘일 때, 매매 0·전월세만 있는 줄도 거래로 셈, 거래 0건 줄은 세지 않음.
 */
import { describe, expect, it } from 'vitest';
import { kaptBucketOf, kaptCheck } from '../src/engine/areaInfo';
import { KAPT_BUCKETS } from '../src/config/areaInfo';

const k = (le60: number, le85: number, le135: number, gt135: number) => ({ le60, le85, le135, gt135 });
const row = (m2: number, sale = 1, rent = 0) => ({ m2, sale, rent });

describe('kaptBucketOf', () => {
  it('경계값은 아래 칸(60 → le60, 85 → le85, 135 → le135), 바로 위는 다음 칸', () => {
    expect(kaptBucketOf(59.99)).toBe('le60');
    expect(kaptBucketOf(60)).toBe('le60');
    expect(kaptBucketOf(60.01)).toBe('le85');
    expect(kaptBucketOf(85)).toBe('le85');
    expect(kaptBucketOf(85.01)).toBe('le135');
    expect(kaptBucketOf(135)).toBe('le135');
    expect(kaptBucketOf(135.01)).toBe('gt135');
    expect(kaptBucketOf(300)).toBe('gt135');
  });
  it('경계 숫자는 KAPT_BUCKETS 한 곳(위 끝은 null)', () => {
    expect(KAPT_BUCKETS.map((b) => b.max)).toEqual([60, 85, 135, null]);
  });
});

describe('kaptCheck', () => {
  it('empty: 네 칸 합 0(거래가 있어도)', () => {
    expect(kaptCheck(k(0, 0, 0, 0), [row(84)])).toEqual({ check: 'empty', buckets: [] });
  });
  it('unchecked: 거래된 줄이 없음(매매·전월세 모두 0인 줄은 거래 아님)', () => {
    expect(kaptCheck(k(10, 20, 0, 0), [])).toEqual({ check: 'unchecked', buckets: [] });
    expect(kaptCheck(k(10, 20, 0, 0), [row(84, 0, 0)])).toEqual({ check: 'unchecked', buckets: [] });
  });
  it('match: 역삼자이 모양(104·156·148·0, 거래 59.98·84.99·114.6)', () => {
    expect(kaptCheck(k(104, 156, 148, 0), [row(59.98), row(84.99), row(114.6)]).check).toBe('match');
  });
  it('(가) 거래된 면적이 0세대 칸에 → zero_bucket(역삼동월드메르디앙 모양)', () => {
    expect(kaptCheck(k(0, 0, 93, 0), [row(81.76), row(84.53), row(103.07)])).toEqual({ check: 'mismatch', reason: 'zero_bucket', buckets: ['le85'] });
  });
  it('(나) 가장 많은 칸에 거래 없음 → largest_bucket_untraded(은마 모양)', () => {
    expect(kaptCheck(k(0, 24, 4400, 0), [row(76.79), row(84.43)])).toEqual({ check: 'mismatch', reason: 'largest_bucket_untraded', buckets: ['le135'] });
  });
  it('(가)(나) 둘 다면 zero_bucket', () => {
    expect(kaptCheck(k(0, 0, 100, 0), [row(50)]).reason).toBe('zero_bucket');
  });
  it('같은 최대 칸이 둘: 그중 하나에 거래가 있으면 match, 둘 다 없으면 mismatch(두 칸 모두)', () => {
    expect(kaptCheck(k(5, 100, 100, 0), [row(120)]).check).toBe('match');
    expect(kaptCheck(k(5, 100, 100, 0), [row(50)])).toEqual({ check: 'mismatch', reason: 'largest_bucket_untraded', buckets: ['le85', 'le135'] });
  });
  it('매매 0·전월세만 있는 줄도 거래로 셈', () => {
    expect(kaptCheck(k(0, 24, 4400, 0), [row(76.79), row(110, 0, 3)]).check).toBe('match');
  });
});
