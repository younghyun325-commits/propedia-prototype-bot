/**
 * 단지 사실 파일 받기(같은 출처 정적 파일 로더 createJsonLoader, 단지마다 한 번 — 실패하면 마스터 값만).
 * DS14-A: 상세(요약 탭)와 실거래가 탭이 같은 캐시를 쓰도록 ListDetail에서 떼어 냄(내용 그대로).
 * 옛 리스트의 useComplexFacts를 가져오면 공용 묶음이 하나 생겨 첫 화면 미리 받기 목록이 늘어(+20바이트) 작은 로더를 둔다(모양 검사는 facts 배열만 — 같은 기준).
 */
import { useEffect, useState } from 'react';
import type { z } from 'zod';
import type { ComplexFactsFile } from '../../../engine/facts/types';
import { complexFactsPath } from '../../../data/complexMaster';
import { createJsonLoader, type JsonLoader } from '../../../data/loadJson';

const FactsShape = {
  safeParse: (v: unknown) => (v && typeof v === 'object' && Array.isArray((v as { facts?: unknown }).facts) ? { success: true, data: v } : { success: false }),
} as unknown as z.ZodType<ComplexFactsFile>;
const factLoaders = new Map<string, JsonLoader<ComplexFactsFile>>();
export function loadFacts(urlId: string): Promise<ComplexFactsFile> {
  let l = factLoaders.get(urlId);
  if (!l) factLoaders.set(urlId, (l = createJsonLoader(complexFactsPath(urlId), FactsShape, `complex-facts/${urlId}.json`)));
  return l.load();
}

/** 받기 전·실패 = null, 받으면 그 단지 파일(다른 단지로 바뀌면 다시 null부터) */
export function useFacts(urlId: string): ComplexFactsFile | null {
  const [f, setF] = useState<{ id: string; file: ComplexFactsFile } | null>(null);
  useEffect(() => {
    let alive = true;
    loadFacts(urlId).then(
      (file) => alive && setF({ id: urlId, file }),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [urlId]);
  return f && f.id === urlId ? f.file : null;
}
