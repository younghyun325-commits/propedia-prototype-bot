/**
 * /data/rules.json을 앱 시작 시 한 번만 불러와 캐시한다. (같은 출처의 정적 파일, 외부 요청 아님)
 */
import { clearDataError, reportDataError } from '../store/dataErrors';
import { useEffect, useState } from 'react';
import type { RulesFile } from './types';

export const RULES_URL = '/data/rules.json';

export type RulesState =
  | { status: 'loading'; data: null; error: null }
  | { status: 'ready'; data: RulesFile; error: null }
  | { status: 'error'; data: null; error: string };

let cache: Promise<RulesFile> | null = null;
let settled: RulesState = { status: 'loading', data: null, error: null };

async function fetchRules(): Promise<RulesFile> {
  const res = await fetch(RULES_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new Error('rules.json이 JSON이 아니에요');
  }
  // P18 A: 스키마(zod)는 따로 받는다(첫 화면 JS에서 뺌)
  const { RulesFileSchema } = await import('./types');
  const parsed = RulesFileSchema.safeParse(json);
  if (!parsed.success) throw new Error('rules.json 형식이 올바르지 않습니다');
  return parsed.data as RulesFile;
}

export function loadRules(): Promise<RulesFile> {
  if (!cache) {
    cache = fetchRules().then(
      (data) => {
        settled = { status: 'ready', data, error: null };
        clearDataError(RULES_URL);
        return data;
      },
      (e: unknown) => {
        settled = {
          status: 'error',
          data: null,
          error: e instanceof Error ? e.message : String(e),
        };
        reportDataError(RULES_URL, 'rules.json', settled.error);
        throw e;
      },
    );
  }
  return cache;
}

/** 테스트용: 캐시를 비운다. */
export function resetRulesCache(): void {
  cache = null;
  settled = { status: 'loading', data: null, error: null };
}

export function useRules(): RulesState {
  const [state, setState] = useState<RulesState>(settled);
  useEffect(() => {
    let alive = true;
    loadRules().then(
      () => alive && setState(settled),
      () => alive && setState(settled),
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
