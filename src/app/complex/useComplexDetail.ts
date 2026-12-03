/**
 * A07-1 B-2 단지 상세 자료: 마스터(리스트가 받았으면 메모리 캐시 그대로 — masterLoader) + 별칭 표 + 단지 사실 파일(리스트 캐시 — loadFacts)
 * + 조건 판정(리스트와 같은 listupRun 결과에서 이 단지 줄 — 다시 계산하는 식 없음). 돈 구간은 리스트와 같은 computeListupMoney.
 * 개인 값은 주소·로그로 내보내지 않는다(주소는 url_id·보기 설정뿐).
 */
import { useMemo } from 'react';
import { z } from 'zod';
import { createJsonLoader } from '../../data/loadJson';
import type { ComplexIdAliasesFile } from '../../domain/complexId';
import type { MasterRow } from '../../data/complexMaster';
import type { ExcludedItem, ListupCondId, ListupItem, ListupResult } from '../../engine/listup/types';
import { confirmCounts, useListupResult, useListupView } from '../listup/useListup';
import { useComplexFacts } from '../listup/useComplexFacts';
import { resolveComplex, type ComplexResolve } from './resolveComplex';
import { defaultTab } from '../listup/defaultTab';

const AliasesHead = z.custom<ComplexIdAliasesFile>((v) => !!v && typeof v === 'object' && typeof (v as { aliases?: unknown }).aliases === 'object');
export const aliasesLoader = createJsonLoader<ComplexIdAliasesFile>('/data/gangnam/complex-id-aliases.json', AliasesHead, 'complex-id-aliases.json');

export type DetailJudge = { kind: 'item'; item: ListupItem } | { kind: 'excluded'; ex: ExcludedItem } | { kind: 'none' };

export function useComplexDetail(urlId: string, enable: readonly ListupCondId[]) {
  const view = useListupView();
  const aliases = aliasesLoader.useData();
  const data = view.load.status === 'ready' ? view.load.data : null;
  const rows = useMemo(() => new Map<string, MasterRow>((data?.master.complexes ?? []).map((r) => [r.cx_id, r])), [data]);
  const resolved: ComplexResolve | null = useMemo(
    () => (data && aliases.status !== 'loading' ? resolveComplex(urlId, rows, aliases.status === 'ready' ? aliases.data.aliases : null) : null),
    [data, aliases, urlId, rows],
  );
  const counts = useMemo(() => confirmCounts(view.fields), [view.fields]);
  const tab = defaultTab(view.fields).tab;
  const result: ListupResult | null = useListupResult(view.fields, view.money, counts.confirmed ? data : null, null, enable, tab);
  const row = resolved && (resolved.kind === 'ok' || resolved.kind === 'retired') ? resolved.row : null;
  const judge: DetailJudge = useMemo(() => {
    if (!result || !row) return { kind: 'none' };
    const item = result.items.find((x) => x.cx_id === row.cx_id);
    if (item) return { kind: 'item', item };
    const ex = result.excluded.find((x) => x.cx_id === row.cx_id);
    return ex ? { kind: 'excluded', ex } : { kind: 'none' };
  }, [result, row]);
  return { ...view, data, rows, resolved, row, result, judge, counts, today: data?.master.built_at ?? '' };
}

/** 사실 파일(단지를 찾은 뒤에만 — 없는 주소로 받지 않게 본문 부품이 부른다). 리스트 캐시를 그대로 쓴다 */
export function useDetailFacts(urlId: string) {
  return useComplexFacts(urlId).state;
}
