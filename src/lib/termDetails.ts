/**
 * P29 B-8 용어 사전 자세한 글(glossaryDetails.ts)은 설명 창을 열 때 한 번 받는다. 첫 화면 묶음에 넣지 않는다.
 * 테스트·미리 받기에서도 부른다(받은 뒤에는 cachedTermDetails로 바로 꺼냄).
 */
import type { GlossaryDetail } from '../config/glossary';

type Details = Readonly<Record<string, GlossaryDetail>>;
let cache: Details | null = null;
let pending: Promise<Details> | null = null;

export function loadTermDetails(): Promise<Details> {
  pending ??= import('../config/glossaryDetails').then((m) => (cache = m.GLOSSARY_DETAILS));
  return pending;
}

export function cachedTermDetails(): Details | null {
  return cache;
}
