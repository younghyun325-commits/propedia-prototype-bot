/**
 * P54 3-1·D182 my_case 문장: 지시 표 문장이 그대로 들어감(금지어에 걸린 낱말 없음 — 바꾼 곳 없음), 숫자 없음(0-9·퍼센트·한자어 수사 + 년/개월/억…·고유어 수사 + 해/달),
 * 금지어 없음, 모두 verified false·checked_on null, 가격·평형·선호 조건은 문장 비움. 숫자 찾기 자체도 시험.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import YAML from 'yaml';
import { numbersIn } from '../src/data/personaRules';
import { forbiddenInPurpose } from '../src/lib/wording';
import { SPLIT_RULE_IDS } from '../src/domain/purposeView';

const doc = YAML.parse(fs.readFileSync(path.resolve(__dirname, '..', 'data', 'rules', 'persona-rules.yaml'), 'utf8')) as {
  rules: { id: string; my_case: Record<string, string>; verified: boolean; checked_on: string | null }[];
};
const of = (id: string) => doc.rules.find((r) => r.id === id)!;

/** 지시 3-1 표 그대로 */
const TABLE: Record<string, [string, string, string]> = {
  reg_land_permit: [
    '직접 살 집이면 구청 허가를 받아 살 수 있어요. 허가를 받으면 정해진 기간 동안 직접 살아야 해요.',
    '이미 집이 있으면, 기존 집을 정해진 기간 안에 처분하는 조건으로 허가를 받는 방식이에요.',
    '허가를 받으면 직접 살아야 해서, 전세를 끼고 사는 방식은 원칙적으로 막혀 있어요. 경매처럼 허가가 필요 없는 예외가 있어요.',
  ],
  reg_adjusted_area: ['이 지역 지정에 따라 대출·세금 규칙이 달라져요.', '집이 두 채가 되는 동안 세금 규칙이 달라질 수 있어요.', '이미 집이 있으면 세금 규칙이 더 무거워질 수 있어요.'],
  reg_speculation_area: ['이 지역 지정에 따라 대출 규칙이 달라져요.', '이 지역 지정에 따라 대출 규칙이 달라져요.', '재건축 단지라면 조합원 자리를 사고파는 데 제한이 생길 수 있어요.'],
  reg_redevelopment: [
    '정비사업이 진행 중이에요. 단계에 따라 살 수 있는 시기와 새 집 입주 시기가 달라요.',
    '정비사업이 진행 중이에요. 입주권도 집 수에 들어갈 수 있어요.',
    '정비사업이 진행 중이에요. 단계에 따라 사고팔 수 있는 조건이 달라요. 입주권도 집 수에 들어갈 수 있어요.',
  ],
  reg_member_transfer: [
    '재건축 단계에 따라 조합원 자리를 넘겨받지 못할 수 있어요.',
    '재건축 단계에 따라 조합원 자리를 넘겨받지 못할 수 있어요.',
    '재건축 단계에 따라 조합원 자리를 넘겨받지 못할 수 있어요. 사기 전에 단계와 예외를 확인하세요.',
  ],
  loan_limit: [
    "대출을 더하면 어떻게 되는지는 '대출 더해 보기'에서 볼 수 있어요.",
    "지금 집이 있으면 대출 조건이 달라질 수 있어요. '대출 더해 보기'에서 볼 수 있어요.",
    '투자 목적 경로에서는 대출을 더한 판정을 하지 않아요.',
  ],
  tax_acquisition_count: [
    '집이 없는 상태에서 사는 경우의 취득세가 적용돼요.',
    '잠시 두 채가 되면, 기한 안에 이전 집을 팔아야 일반 세율이 적용돼요.',
    '이미 가진 집 수에 따라 취득세가 무거워질 수 있어요. 주거용 오피스텔·입주권도 집 수에 들어갈 수 있어요.',
  ],
};

describe('P54 my_case 문장', () => {
  it('지시 표 문장 그대로(세 목적)', () => {
    for (const [id, [a, b, c]] of Object.entries(TABLE)) expect(of(id).my_case).toEqual({ first_home: a, move_up: b, remote_investor: c });
    // P56 D192: reg_dong_notice는 P56 지시 문장(세 목적 같음 — tests/p56-dong-notice가 본다)
    expect(Object.keys(TABLE).sort()).toEqual(SPLIT_RULE_IDS.filter((id) => id !== 'reg_dong_notice').sort());
  });
  it('숫자 없음·금지어 없음', () => {
    for (const r of doc.rules)
      for (const t of Object.values(r.my_case)) {
        expect(numbersIn(t), `${r.id}: ${t}`).toEqual([]);
        expect(forbiddenInPurpose(t), `${r.id}: ${t}`).toEqual([]);
      }
  });
  it('문장이 있는 규칙만 확인(P63-2d 일괄 승인), 가격·평형·선호·regulation은 문장 비움·확인 전', () => {
    for (const r of doc.rules) {
      const split = (SPLIT_RULE_IDS as readonly string[]).includes(r.id);
      expect(r.verified, r.id).toBe(split);
      expect(r.checked_on, r.id).toBe(split ? '2026-11-30' : null);
      if (!split) expect(r.my_case).toEqual({});
    }
  });
  it('숫자 찾기: 세율·기간·금액·비율을 잡고, 집 세는 말·낱말 속 글자는 잡지 않는다', () => {
    for (const bad of ['2년 동안 살아야 해요', '세율 8%예요', '삼년 안에 팔아요', '이억 원 넘으면', '오십퍼센트', '두 해 안에', '세 달 뒤', '１２개월']) expect(numbersIn(bad), bad).not.toEqual([]);
    for (const ok of ['집이 두 채가 되는 동안', '일반 세율이 적용돼요', '이 지역 지정에 따라 대출 규칙이 달라져요.', '이미 가진 집 수', '구청 허가', '오피스텔·입주권', '사기 전에']) expect(numbersIn(ok), ok).toEqual([]);
  });
});
