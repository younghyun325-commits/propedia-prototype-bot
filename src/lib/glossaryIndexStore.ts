/**
 * P29 B-8 용어 목록(glossaryTerms.ts)과 용어 찾기(termMatch.ts)는 첫 화면 묶음에 넣지 않는다. 화면 묶음을 받을 때 함께 받는다
 * (lazyScreens.tsx SCREEN_LOADERS가 loadGlossaryIndex를 같이 기다림 — 화면이 그려질 때는 이미 있어서 ? 버튼이 늦게 붙지 않음).
 * 자세한 글(glossaryDetails.ts)은 더 늦게, 설명 창을 열 때(termDetails.ts).
 */
import type { GlossaryIndexEntry } from '../config/glossary';

export interface GlossaryIndexModule {
  findTerms: (text: string) => { id: string; start: number; end: number; text: string }[];
  glossaryIndexEntry: (id: string) => GlossaryIndexEntry | undefined;
}

let mod: GlossaryIndexModule | null = null;
let pending: Promise<GlossaryIndexModule> | null = null;
const listeners = new Set<() => void>();

export function loadGlossaryIndex(): Promise<GlossaryIndexModule> {
  pending ??= import('./termMatch').then((m) => {
    mod = m;
    for (const l of [...listeners]) l();
    return m;
  });
  return pending;
}

export function glossaryIndexNow(): GlossaryIndexModule | null {
  return mod;
}

export function subscribeGlossaryIndex(l: () => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
