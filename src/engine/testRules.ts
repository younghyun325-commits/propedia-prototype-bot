/** 테스트 전용: public/data/rules.json을 읽는다. 앱 코드에서 import하지 않는다. */
import fs from 'node:fs';
import path from 'node:path';
import type { Rule, RulesFile } from '../data/types';
import { isPending, type Calc, type Result } from './types';

export function loadTestRules(): Rule[] {
  const p = path.resolve(__dirname, '../../public/data/rules.json');
  return (JSON.parse(fs.readFileSync(p, 'utf8')) as RulesFile).rules;
}

export function ok<T>(r: Result<T>): Calc<T> {
  if (isPending(r)) throw new Error(`Pending: ${r.rule_key} ${r.message}`);
  return r;
}
