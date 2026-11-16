/**
 * 같은 출처의 정적 JSON(/data/*.json)을 한 번만 불러와 캐시하는 로더 팩토리.
 * loadRules와 같은 방식(Promise 캐시, 상태 스냅샷, 한국어 오류). 외부 요청이 아니다.
 */
import { clearDataError, reportDataError } from '../store/dataErrors';
import { useEffect, useState } from 'react';
import type { z } from 'zod';

export type LoadState<T> =
  | { status: 'loading'; data: null; error: null }
  | { status: 'ready'; data: T; error: null }
  | { status: 'error'; data: null; error: string };

export interface JsonLoader<T> {
  load: () => Promise<T>;
  reset: () => void;
  /** enabled가 false면 불러오지 않고 지금 상태(캐시)만 돌려준다 */
  useData: (enabled?: boolean) => LoadState<T>;
}

export function createJsonLoader<T>(
  url: string,
  schema: z.ZodType<T>,
  fileName: string,
): JsonLoader<T> {
  let cache: Promise<T> | null = null;
  let settled: LoadState<T> = { status: 'loading', data: null, error: null };

  async function fetchIt(): Promise<T> {
    let res: Response;
    try {
      res = await fetch(url);
    } catch {
      throw new Error('네트워크 오류');
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      throw new Error(`${fileName}이 JSON이 아니에요(아직 수집 전일 수 있어요)`);
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) throw new Error(`${fileName} 형식이 올바르지 않습니다`);
    return parsed.data;
  }

  function load(): Promise<T> {
    if (!cache) {
      cache = fetchIt().then(
        (data) => {
          settled = { status: 'ready', data, error: null };
          clearDataError(url);
          return data;
        },
        (e: unknown) => {
          const message = e instanceof Error ? e.message : String(e);
          settled = { status: 'error', data: null, error: message };
          // P20 C-5 화면 위 "자료를 불러오지 못했어요" 안내(AppShell DataErrorBanner)
          reportDataError(url, fileName, message);
          throw e;
        },
      );
    }
    return cache;
  }

  function reset(): void {
    cache = null;
    settled = { status: 'loading', data: null, error: null };
  }

  function useData(enabled = true): LoadState<T> {
    const [state, setState] = useState<LoadState<T>>(settled);
    useEffect(() => {
      if (!enabled) return;
      let alive = true;
      load().then(
        () => alive && setState(settled),
        () => alive && setState(settled),
      );
      return () => {
        alive = false;
      };
    }, [enabled]);
    return state;
  }

  return { load, reset, useData };
}
