/**
 * P56 D192 "이 동에 걸린 고시"(reg_dong_notice): 단지가 있는 법정동에 걸린 동 단위 고시(저장소 gosi.json). 순수 — 앱 카드·MCP 공용.
 * 동 단위 = by_bjd[동]의 항목 중 강남구 전체(SGG)·서울 전체(city_wide)가 아닌 것(법정동·필지 범위). 문서마다 하나로 묶는다.
 * 지금 자료: 압구정동 D1(지구단위계획)·D5(토지거래허가구역 재지정), 일원동 D9(모아타운 관리계획), 대치동 D10(개발행위허가 제한).
 * 판정에는 쓰지 않는다(D171) — 카드 설명용.
 */
import type { GosiFile } from '../data/gosi';

export interface DongNotice {
  docId: string;
  title: string;
  /** 저장소 원문 링크(없으면 null) */
  url: string | null;
}

export function dongNoticesOf(gosi: Pick<GosiFile, 'by_bjd' | 'items' | 'documents' | 'city_wide'> | null | undefined, bjd: string | null | undefined): DongNotice[] {
  if (!gosi || !bjd) return [];
  const keys = gosi.by_bjd[bjd]?.item_keys ?? [];
  const cityWide = new Set(gosi.city_wide ?? []);
  const docs: string[] = [];
  for (const k of keys) {
    if (cityWide.has(k)) continue;
    const it = gosi.items.find((i) => i.item_key === k);
    if (!it || it.scope_type === 'SGG' || it.scope_type === 'SIDO') continue;
    if (!docs.includes(it.doc_id)) docs.push(it.doc_id);
  }
  return docs.flatMap((id) => {
    const d = gosi.documents.find((x) => x.doc_id === id);
    return d ? [{ docId: id, title: d.short_title ?? d.title, url: d.source_url ?? null }] : [];
  });
}
