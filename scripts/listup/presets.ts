/**
 * A04 J-1 리스트업 검토용 프리셋 8개: A02 N1~N4 원래 판(추론 값은 확인 전) + 모든 칸을 확인됨으로 바꾼 판(N1c~N4c).
 * 돈은 확인된 돈 칸으로 lib/listupMoney `computeListupMoney`(화면과 같은 함수, 금리·상품 파일 포함)가 만든다. 네트워크 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { INTAKE_PRESETS } from '../../src/dev/presets';
import { computeListupMoney, type ListupMoneyContext } from '../../src/lib/listupMoney';
import type { Rule, RatesFile, Product } from '../../src/data/types';
import type { IntakeField, IntakeFields } from '../../src/domain/intakeStored';
import type { ListupProfile } from '../../src/engine/listup/types';

export const REVIEW_TODAY = '2026-12-01';

export function fundingContext(root: string): ListupMoneyContext {
  const read = <T>(...p: string[]) => JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', ...p), 'utf8')) as T;
  return {
    rules: read<{ rules: Rule[] }>('rules.json').rules,
    asOf: REVIEW_TODAY,
    rates: read<RatesFile>('rates.json'),
    products: [...read<{ products: Product[] }>('products', 'mortgage.json').products, ...read<{ products: Product[] }>('products', 'credit.json').products],
  };
}

export interface ListupPreset {
  id: string;
  name: string;
  profile: ListupProfile;
}

const allConfirmed = (fields: IntakeFields): IntakeFields =>
  Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, { ...(f as IntakeField), confirmed: true }])) as IntakeFields;

export function listupPresets(root: string): ListupPreset[] {
  const ctx = fundingContext(root);
  const out: ListupPreset[] = [];
  for (const p of INTAKE_PRESETS) {
    const base = p.profile().fields;
    for (const [id, fields] of [
      [p.id, base],
      [`${p.id}c`, allConfirmed(base)],
    ] as const)
      out.push({ id, name: `${p.name}${id.endsWith('c') ? '(모두 확인됨)' : '(원래 판)'}`, profile: { fields, money: computeListupMoney(fields, p.sections(), ctx).money } });
  }
  return out;
}
