/**
 * A05-1 F 단지별 사실 파일(complex-facts/<url_id>.json)은 카드가 **화면에 들어올 때만** 받는다(IntersectionObserver, 받으면 메모리 캐시, 동시에 최대 4개).
 * 고시 칩의 사업 이름·원문 주소는 future-projects.json(13KB)을 고시 단계 사실이 있는 카드가 처음 보일 때 한 번. 실패해도 카드 나머지는 그대로.
 * 받기는 같은 출처 정적 파일 로더(createJsonLoader)만 — 새 fetch 자리 없음.
 */
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { complexFactsPath } from '../../data/complexMaster';
import { createJsonLoader, type JsonLoader } from '../../data/loadJson';
import { FUTURE_PROJECTS_URL } from '../../data/future';
import type { ComplexFactsFile } from '../../engine/facts/types';

export const FACTS_MAX_CONCURRENT = 4;

const FactsHead = z.custom<ComplexFactsFile>((v) => !!v && typeof v === 'object' && Array.isArray((v as { facts?: unknown }).facts));
export interface ProjectBrief {
  id: string;
  name: string;
  sources: { title: string; url: string | null; date: string | null }[];
}
const ProjectsHead = z.custom<{ projects: ProjectBrief[] }>((v) => !!v && typeof v === 'object' && Array.isArray((v as { projects?: unknown }).projects));
export const projectsLoader = createJsonLoader(FUTURE_PROJECTS_URL, ProjectsHead, 'future-projects.json');

const loaders = new Map<string, JsonLoader<ComplexFactsFile>>();
const done = new Map<string, ComplexFactsFile | 'error'>();
let running = 0;
const queue: (() => void)[] = [];

function pump(): void {
  while (running < FACTS_MAX_CONCURRENT && queue.length) queue.shift()!();
}

/** 사실 파일 하나 받기(동시에 최대 4개, 같은 파일은 한 번) */
export function loadFacts(urlId: string): Promise<ComplexFactsFile> {
  const hit = done.get(urlId);
  if (hit && hit !== 'error') return Promise.resolve(hit);
  let l = loaders.get(urlId);
  if (!l) loaders.set(urlId, (l = createJsonLoader(complexFactsPath(urlId), FactsHead, `complex-facts/${urlId}.json`)));
  const loader = l;
  return new Promise((resolve, reject) => {
    queue.push(() => {
      running += 1;
      loader.load().then(
        (d) => {
          done.set(urlId, d);
          running -= 1;
          pump();
          resolve(d);
        },
        (e: unknown) => {
          done.set(urlId, 'error');
          running -= 1;
          pump();
          reject(e);
        },
      );
    });
    pump();
  });
}

/** 테스트용: 캐시·대기열 비우기 */
export function resetFactsCache(): void {
  loaders.clear();
  done.clear();
  queue.length = 0;
  running = 0;
}

export type FactsState = { status: 'idle' | 'loading' | 'error' } | { status: 'ready'; facts: ComplexFactsFile };

/** 카드 요소가 화면에 들어오면 받기 시작 */
export function useComplexFacts(urlId: string): { ref: React.RefObject<HTMLElement | null>; state: FactsState } {
  const ref = useRef<HTMLElement | null>(null);
  const cached = done.get(urlId);
  const [state, setState] = useState<FactsState>(cached && cached !== 'error' ? { status: 'ready', facts: cached } : { status: 'idle' });
  useEffect(() => {
    const hit = done.get(urlId);
    if (hit && hit !== 'error') return;
    const el = ref.current;
    let alive = true;
    const start = () => {
      loadFacts(urlId).then(
        (facts) => alive && setState({ status: 'ready', facts }),
        () => alive && setState({ status: 'error' }),
      );
    };
    if (!el || typeof IntersectionObserver === 'undefined') {
      start();
      return () => {
        alive = false;
      };
    }
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        io.disconnect();
        start();
      }
    });
    io.observe(el);
    return () => {
      alive = false;
      io.disconnect();
    };
  }, [urlId]);
  return { ref, state };
}

/** 사업 이름·원문(고시 칩) */
export function useProjects(enabled: boolean): ProjectBrief[] | null {
  const s = projectsLoader.useData(enabled);
  return s.status === 'ready' ? s.data.projects : null;
}
