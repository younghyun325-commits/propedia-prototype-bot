/**
 * A07-2 F-1 나에게 중요한 규칙. `/pro`의 P54 '나에게 중요한 것'과 **같은 함수**(domain/purposeView purposeViewOf — 같은 규칙 표·목적별 순서·문장·근거, MCP와도 같음).
 * 그 카드 부품(PurposeViewSection)은 지도 화면이 계산한 신호등 결과(FitResult)를 받아야 해 여기서는 같은 함수의 결과(항목)를 그린다.
 * 단지 사실: 토지거래허가는 리스트업 엔진이 이 단지에 걸린다고 본 것(ruleStatus) + 실거주일 때 신호등 규제 줄과 같은 문장(lib/regulationImpact LIVE_APARTMENT_TEXT),
 * 조정대상지역·투기과열지구는 regulations.json, 정비사업은 사실 `gosi.{사업}.stage`(구역 안 사업), 동 단위 고시는 gosi.json. 목적은 프로필 질문 1·4로 정한 값.
 * 규칙 숫자(세율·기간·비율)는 문장에 없다(persona-rules 검사). 확인 전 규칙은 '확인 전' 배지.
 */
import { useMemo, useState } from 'react';
import { gangnamLoaders } from '../../../data/loadGangnam';
import { personaRulesLoader } from '../../../data/loadPersonaRules';
import { regulationsLoader } from '../../../data/loadRegulations';
import { docIdForRegulation } from '../../../config/regulationLinks';
import { PREFERENCES } from '../../../config/preferences';
import { PURPOSE_LABEL } from '../../../domain/purpose';
import { areaRegsOf, purposeViewOf, type PurposeFacts } from '../../../domain/purposeView';
import { dongNoticesOf } from '../../../domain/dongNotices';
import type { ProsCons } from '../../../domain/prosConsRules';
import { LIVE_APARTMENT_TEXT } from '../../../lib/regulationImpact';
import { UNVERIFIED_BADGE } from '../../../lib/regulationText';
import { PROS_CONS_COPY as prosConsCopy } from '../../../lib/prosConsCopy';
import { useAnalysisStore } from '../../../store/analysis';
import type { UseKind } from '../../../store/analysis';
import type { MasterRow } from '../../../data/complexMaster';
import type { Fact } from '../../../engine/facts/types';
import type { ListupItem } from '../../../engine/listup/types';
import { RuleBadge } from '../../listup/ComplexCard';
import { useProjects } from '../../listup/useComplexFacts';
import { COMPLEX_COPY as C } from '../complexCopy';
import SectionShell from './SectionShell';

const OPEN = 3;

export default function RulesSection({ row, item, facts, use }: { row: MasterRow; item: ListupItem | null; facts: readonly Fact[] | null; use: UseKind | null }) {
  const purpose = useAnalysisStore((s) => s.purpose);
  const persona = personaRulesLoader.useData();
  const regs = regulationsLoader.useData();
  const gosi = gangnamLoaders.gosi.useData();
  const stageFact = (facts ?? []).find((f) => /^gosi\.[^.]+\.stage$/.test(f.id) && f.status === 'ok') ?? null;
  const projects = useProjects(!!stageFact);
  const [more, setMore] = useState(false);
  const view = useMemo(() => {
    const reg = regs.status === 'ready' ? regs.data : null;
    const landReg = reg?.regulations.find((r) => r.id === 'land-permit-seoul-apt') ?? null;
    // 신호등 규제 줄과 같은 문장(실거주 아파트 + 토지거래허가) — 그 밖의 경우는 줄 없음(P49 prosConsRules regulationLine과 같은 조건)
    const rules: ProsCons['rules'] =
      item?.ruleStatus && use === 'live'
        ? [
            {
              key: 'regulation',
              text: LIVE_APARTMENT_TEXT,
              source: prosConsCopy.regulationSource,
              asOf: landReg?.asOf ?? null,
              ...(item.ruleStatus === 'unverified' ? { badge: UNVERIFIED_BADGE } : {}),
              link: { kind: 'regulation' as const, docId: docIdForRegulation('land-permit-seoul-apt') },
            },
          ]
        : [];
    const pc: ProsCons = { good: [], short: [], rules, undetermined: [], noBudget: false };
    const pid = stageFact ? stageFact.id.split('.')[1]! : null;
    const redevelopment: PurposeFacts['redevelopment'] = pid ? { name: projects?.find((p) => p.id === pid)?.name ?? pid, stage: typeof stageFact?.value === 'string' ? stageFact.value : null } : null;
    return purposeViewOf({
      purpose,
      result: null,
      prosCons: pc,
      facts: { areaRegs: areaRegsOf(reg), redevelopment, dongNotices: dongNoticesOf(gosi.status === 'ready' ? gosi.data : null, row.bjd_code) },
      file: persona.status === 'ready' ? persona.data : null,
      use: use ?? 'live',
      prefLabel: (id) => PREFERENCES.find((p) => p.id === id)?.label ?? id,
    });
  }, [regs, item, use, stageFact, projects, purpose, gosi, row.bjd_code, persona]);
  const shown = more ? view.items : view.items.slice(0, OPEN);
  return (
    <SectionShell id="rules" title={C.sec.rules} source={C.sourceLine('목적별 규칙(persona-rules) · 규제 지정 정보 · 계획·사업 고시', regs.status === 'ready' ? (regs.data.regulations[0]?.asOf ?? null) : null)}>
      <p className="text-xs text-ink-muted" data-testid="rules-purpose">
        {purpose === 'unset' ? C.rulesUnset : C.rulesPurpose(PURPOSE_LABEL[purpose])}
      </p>
      <ol className="space-y-2" data-testid="rules-list" data-count={view.items.length}>
        {shown.map((it, i) => (
          <li key={it.id} className="space-y-0.5 rounded-card border border-border p-3 text-sm" data-testid="rules-item" data-rule={it.id}>
            <p className="flex flex-wrap items-center gap-1 font-medium">
              <span aria-hidden="true">{i + 1}.</span>
              <span className="rounded bg-surface px-1.5 text-xs text-ink-sub">{it.category}</span>
              {it.name}
              {!it.verified && <RuleBadge verified={false} />}
            </p>
            {it.line && <p>{it.line.text}</p>}
            {it.note && <p className="text-ink-sub">{it.note}</p>}
            {it.myCase && (
              <p>
                <span className="text-ink-sub">{C.ruleMyCase}</span> {it.myCase}
              </p>
            )}
            {it.sources[0]?.url ? (
              <a href={it.sources[0].url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs underline">
                {C.ruleSource}
              </a>
            ) : (
              <p className="text-xs text-ink-muted">{C.ruleSourceNone}</p>
            )}
          </li>
        ))}
      </ol>
      {view.items.length > OPEN && (
        <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)} className="inline-flex min-h-11 items-center text-sm text-primary-ink underline" data-testid="rules-more">
          {more ? C.ruleLess : C.ruleMore(view.items.length - OPEN)}
        </button>
      )}
      <p className="text-xs text-ink-muted">{C.rulesNote}</p>
    </SectionShell>
  );
}
