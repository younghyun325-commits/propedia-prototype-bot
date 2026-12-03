/**
 * A06-2 D-5 (가장 중요): 프리셋 N1c·N2c·N3c·N4c × 강남구 전체 남은 단지(known_fit·unknown_only·no_budget 모두) × 지금 자료로
 * pickSentences → guardSentences가 **모두 통과**하고 2~3문장. 카드는 사실 파일을 받기 전(마스터만)과 받은 뒤 둘 다 그리므로 두 경우를 다 본다.
 * 4개 프리셋 전부 1초 안쪽이라 verify에 그대로 둔다(따로 떼지 않음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { listupPresets } from '../../../scripts/listup/presets';
import { loadListupData } from '../../../scripts/listup/loadData';
import { listupRun } from '../../../src/engine/listup/run';
import { masterFacts, factLookup } from '../../../src/engine/explain/facts';
import { explainCard, suppressForCautions } from '../../../src/engine/explain/pick';
import { cautionsOf } from '../../../src/app/listup/listView';
import type { Fact } from '../../../src/engine/facts/types';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const data = loadListupData(ROOT);
const rows = new Map(data.master.complexes.map((r) => [r.cx_id, r]));
const today = data.master.built_at;
const presets = listupPresets(ROOT).filter((p) => ['N1c', 'N2c', 'N3c', 'N4c'].includes(p.id));
const factsOf = (urlId: string): Fact[] => (JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-facts', `${urlId}.json`), 'utf8')) as { facts: Fact[] }).facts;

describe('A06-2 전체 단지 가드 통과', () => {
  for (const p of presets)
    it(`${p.id}: 남은 단지 전부 × (마스터만 · 사실 파일)`, () => {
      const r = listupRun(p.profile, data, { today });
      expect(r.items.length).toBeGreaterThan(0);
      const fails: string[] = [];
      const use = p.profile.fields.use?.confirmed ? (p.profile.fields.use.value as string) : null;
      for (const item of r.items) {
        // A07-0: 카드처럼 보이는 주의 줄과 같은 뜻의 문장은 고르지 않음
        const suppress = suppressForCautions(cautionsOf(item, use).map((c) => c.kind));
        for (const file of [null, factsOf(item.url_id)]) {
          const { sentences, guard } = explainCard(item, factLookup(masterFacts(rows.get(item.cx_id), item, null), file), p.profile, { today, suppress });
          if (sentences.some((s) => suppress.includes(s.template_id ?? ''))) fails.push(`${item.cx_id} 주의 줄과 겹치는 문장`);
          if (!guard.ok || sentences.length < 2 || sentences.length > 3)
            fails.push(`${item.cx_id} ${item.name} ${file ? '사실 파일' : '마스터'}: ${JSON.stringify(guard.failures)} ${JSON.stringify(sentences.map((s) => s.text))}`);
        }
      }
      expect(fails.slice(0, 20), `실패 ${fails.length}건`).toEqual([]);
    });
});
