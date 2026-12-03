/**
 * P40 C-1 이름 한 곳: 칩·패널·팝업·동별 안내·카드에서 조건 이름이 domain/conditionForm 값과 같다. 같은 값에 다른 이름이 없다.
 * - 칩 이름 = conditionForm 이름(묶음 칩: 평형대 = regions.band 이름, 선호 조건 = PREF_CHIP_LABEL), 패널 줄 이름 = 정의 이름, 팝업 질문·선택지 = ask.
 * - 화면 코드(칩·편집 창·칩 바·팝업·패널·동별 탭·신호등 설명)에 조건 이름을 글자로 박지 않는다(검색 검사, 주석 제외).
 * - 옛 이름(면적 구간(오피스텔)·자료로 계산·내가 입력·질문 3개에서 고름·대출 함께 봄·AI가 추측)은 src 어디에도 없다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONDITION_DEFS, PREF_CHIP_LABEL, conditionLabel } from '../src/domain/conditionForm';
import { buildChips, fieldValueText } from '../src/lib/conditionChips';
import { itemRows } from '../src/lib/conditionPanelModel';
import { profileFromSections } from '../src/engine/conditions/profile';
import { PRESETS } from '../src/dev/presets';

const ROOT = process.cwd();
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/\s.*$/gm, '');
const read = (rel: string) => strip(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

/** 짧아서 다른 문장에도 흔히 나오는 이름은 글자 검사에서 뺀다(그래도 칩·패널 값 비교는 함) */
const COMMON = new Set(['대출', '평형대', '관심 동', '집 종류', '활용 방식', '입주 시기']);
const UI_FILES = [
  'src/lib/conditionChips.ts',
  'src/components/conditions/ConditionEditor.tsx',
  'src/components/conditions/ConditionChipBar.tsx',
  'src/components/conditions/QuestionPopup.tsx',
  'src/components/conditions/ConditionPanel.tsx',
  'src/components/conditions/ConditionOverlays.tsx',
  'src/components/DashTopBarExtras.tsx',
  'src/features/map/panel/DongTab.tsx',
  'src/lib/dongCopy.ts',
  'src/lib/conditionCopy.ts',
  'src/lib/conditionPanelModel.ts',
];
// '내가 입력'은 이름표(따옴표 안)로만 본다("내가 입력한 값이에요" 같은 문장은 출처 이름이 아님)
const RETIRED = ['면적 구간(오피스텔)', '자료로 계산', "'내가 입력'", '질문 3개에서 고름', '대출 함께 봄', 'AI가 추측', 'AI 대화에서 내가 말함'];

describe('P40 이름 = conditionForm', () => {
  const s = PRESETS[0]!.build().sections;
  const p = profileFromSections(s, { now: '2026-11-21T00:00:00.000Z', batchId: 'l' });
  it('칩 이름', () => {
    const chips = buildChips(p, { dongName: (b) => b, limitTarget: 'max_purchase' });
    const want: Record<string, string> = {
      'listing.use': conditionLabel('listing.use'),
      'listing.assetTypes': conditionLabel('listing.assetTypes'),
      band: conditionLabel('regions.band'),
      'conditions.dongs': conditionLabel('conditions.dongs'),
      prefs: PREF_CHIP_LABEL,
      'funding.totalAssetsMan': conditionLabel('funding.totalAssetsMan'),
      loan: conditionLabel('funding.loanChoice'),
      'price.limit': conditionLabel('price.limit'),
    };
    for (const c of chips) expect(c.label, c.key).toBe(want[c.key] ?? conditionLabel(c.key));
    // 가격 기준은 기준이 달라도 이름 하나(값 글이 다름)
    const assets = buildChips(p, { dongName: (b) => b, limitTarget: 'assets' }).find((c) => c.key === 'price.limit')!;
    expect(assets.label).toBe(conditionLabel('price.limit'));
  });
  it('패널 줄 이름·값 이름(값 이름은 valueLabels)', () => {
    for (const g of ['use', 'home', 'place', 'money', 'loan'] as const)
      for (const r of itemRows(p, g, (b) => b)) {
        expect(r.def.label).toBe(conditionLabel(r.def.key));
        const vl = r.def.valueLabels;
        const v = p.fields[r.def.key]?.value;
        if (vl && typeof v === 'string') expect(r.valueText).toBe(vl[v]);
      }
    expect(fieldValueText('funding.loanChoice', 'use', (b) => b)).toBe(CONDITION_DEFS.find((d) => d.key === 'funding.loanChoice')!.valueLabels!.use);
  });
  it('화면 코드에 조건 이름 글자가 없다(conditionForm에서 읽음)', () => {
    const hits: string[] = [];
    for (const f of UI_FILES) {
      const src = read(f);
      for (const d of CONDITION_DEFS) {
        if (COMMON.has(d.label) || d.key.startsWith('pref.')) continue;
        if (src.includes(`'${d.label}'`) || src.includes(`"${d.label}"`) || src.includes(`>${d.label}<`)) hits.push(`${f}: ${d.label}`);
      }
    }
    expect(hits).toEqual([]);
  });
  it('옛 이름은 src 어디에도 없다', () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(e.name)) {
          const src = strip(fs.readFileSync(full, 'utf8'));
          for (const w of RETIRED) if (src.includes(w)) hits.push(`${path.relative(ROOT, full)}: ${w}`);
        }
      }
    };
    walk(path.join(ROOT, 'src'));
    expect(hits).toEqual([]);
  });
});
