/**
 * DS10 S8(D536) 사업마다 `조감도`·`배치도` 공식 자료 찾기 + 지도 "미래 모습"으로 그릴 수 있는 사업인지.
 * - 자료 = future-projects.json(조감도 기록 renderings — 사람이 확인한 link_only 기록) + massing/index.json(계획 모형 출처 중 이름에 '배치도'가 든 것).
 * - 공식 기관 주소(.go.kr — isOfficialUrl)만. 그림은 가져오지 않고 그 기관 페이지 링크만(새 창).
 * - 정비사업 자료(redev — 상세 개발 계획 박스)와 미래 사업 자료는 id가 달라, 정비사업 정보몽땅 주소의 cafeId가 같으면 같은 사업으로 본다.
 *   cafeId가 없으면 이름(미래 사업 이름이 정비사업 이름을 품음)으로만.
 * 같은 출처 정적 파일 둘을 한 번만 받는다(세션 메모리).
 */
import { useEffect, useState } from 'react';
import { isOfficialUrl } from '../../../domain/officialUrl';

export const FUTURE_PROJECTS_URL = '/data/gangnam/future-projects.json';
export const MASSING_INDEX_URL = '/data/massing/index.json';

type PlanNum = { value: number; source: string; page?: number | null } | null;
export interface FutureFiles {
  projects: readonly {
    id: string;
    name: string;
    renderings?: readonly { url: string | null; rights?: string }[];
    rights_hold?: boolean;
    zone?: unknown;
    numbers?: { max_floors?: PlanNum; households?: PlanNum; height_m?: PlanNum };
    sources?: readonly { id: string; title: string; gosi_no?: string | null; date?: string | null }[];
  }[];
  massing: readonly { project: string; sources?: readonly { title: string; url: string | null }[] }[];
}

export interface FutureSources {
  /** 조감도 공식 페이지(없으면 null) */
  rendering: string | null;
  /** 배치도 공식 페이지(없으면 null) */
  layout: string | null;
  /** 지도 "미래 모습"으로 그릴 수 있는 미래 사업 id(구역이 있고 권리 보류가 아님) */
  futureId: string | null;
}

/** 순수: 정비사업 정보몽땅 주소의 cafeId */
export function cafeIdOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const direct = u.searchParams.get('cafeId');
    if (direct) return direct;
    const inner = u.searchParams.get('cntntsUrl');
    return inner ? new URL(inner).searchParams.get('cafeId') : null;
  } catch {
    return null;
  }
}

/** 순수: 정비사업 하나에 맞는 미래 사업(아래 두 함수 공용 — cafeId 먼저, 없으면 이름) */
function projectFor(redev: { name: string; url: string | null }, files: FutureFiles): FutureFiles['projects'][number] | undefined {
  const cafe = cafeIdOf(redev.url);
  const massingOf = (id: string) => files.massing.find((m) => m.project === id);
  const urlsOf = (p: FutureFiles['projects'][number]) => [...(p.renderings ?? []).map((r) => r.url), ...(massingOf(p.id)?.sources ?? []).map((s) => s.url)];
  const name = redev.name.replace(/\s+/g, '');
  return (cafe ? files.projects.find((x) => urlsOf(x).some((u) => cafeIdOf(u) === cafe)) : undefined) ?? (name.length >= 2 ? files.projects.find((x) => x.name.replace(/\s+/g, '').includes(name)) : undefined);
}

/**
 * DS10 S12(D544) "계획대로 되면"의 계획 숫자 줄 — 미래 사업 파일(future-projects.json)에서 **출처(고시 번호·쪽)가 붙은 숫자만**:
 * 최고 층수 · 세대수 · 최고 높이(고시 높이일 때만). 용적률·건폐율은 전문 용어라 넣지 않는다(쉬운 말 규칙). 출처는 글 한 줄(ⓘ 안에 넣음).
 * 가격·앞날 말(오른다·완공 예정 등) 없음 — 고시에 적힌 계획 숫자 그대로.
 */
export interface PlanNumbers {
  /** "최고 49층 · 268세대" 같은 한 줄 */
  line: string;
  /** ⓘ 안 출처 한 줄("강남구 공고 제2026-2347호 7쪽 · 2026-10-06") */
  source: string;
}
export function planNumbersFor(redev: { name: string; url: string | null }, files: FutureFiles | null): PlanNumbers | null {
  if (!files) return null;
  const p = projectFor(redev, files);
  if (!p?.numbers) return null;
  const srcOf = (n: PlanNum) => (n && Number.isFinite(n.value) ? p.sources?.find((s) => s.id === n.source) : undefined);
  const parts: { text: string; n: PlanNum }[] = [];
  const f = p.numbers.max_floors;
  if (srcOf(f ?? null)) parts.push({ text: `최고 ${f!.value}층`, n: f! });
  const h = p.numbers.households;
  if (srcOf(h ?? null)) parts.push({ text: `${h!.value.toLocaleString('ko-KR')}세대`, n: h! });
  const m = p.numbers.height_m;
  if (srcOf(m ?? null)) parts.push({ text: `높이 ${m!.value}m`, n: m! });
  if (!parts.length) return null;
  // 출처마다 "고시 번호 n쪽 · 날짜"(숫자마다 다른 고시일 수 있음)
  const ids = [...new Set(parts.map((x) => x.n!.source))];
  const source = ids
    .map((id) => {
      const s = p.sources!.find((x) => x.id === id)!;
      const pages = [...new Set(parts.filter((x) => x.n!.source === id).map((x) => x.n!.page).filter((x): x is number => typeof x === 'number'))];
      const where = [s.gosi_no ?? s.title, pages.length ? `${pages.join('·')}쪽` : null].filter(Boolean).join(' ');
      return [where, s.date].filter(Boolean).join(' · ');
    })
    .join(' / ');
  return { line: parts.map((x) => x.text).join(' · '), source };
}

/** 순수: 정비사업 하나(이름·공식 주소)에 맞는 조감도·배치도·미래 모습 */
export function futureSourcesFor(redev: { name: string; url: string | null }, files: FutureFiles | null): FutureSources {
  const none: FutureSources = { rendering: null, layout: null, futureId: null };
  if (!files) return none;
  const massingOf = (id: string) => files.massing.find((m) => m.project === id);
  const p = projectFor(redev, files);
  if (!p) return none;
  const rendering = (p.renderings ?? []).find((r) => isOfficialUrl(r.url))?.url ?? null;
  const layout = (massingOf(p.id)?.sources ?? []).find((s) => s.title.includes('배치도') && isOfficialUrl(s.url))?.url ?? null;
  return { rendering, layout, futureId: p.zone && !p.rights_hold ? p.id : null };
}

let filesP: Promise<FutureFiles | null> | null = null;
const getJson = (u: string) =>
  fetch(u)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

/** 두 파일을 한 번만 받는다(못 받으면 null — 그때 단추 대신 "모으고 있어요") */
/** DS10 보충 2(D538) 한 줄 안에서 이미 나온 주소면 그리지 않음(원문 ↗을 먼저 두므로 같은 주소면 원문 하나만 남음) */
export const notSeen = (url: string | null | undefined, seen: readonly (string | null | undefined)[]): string | null => (url && !seen.includes(url) ? url : null);

export function loadFutureFiles(): Promise<FutureFiles | null> {
  filesP ??= Promise.all([getJson(FUTURE_PROJECTS_URL), getJson(MASSING_INDEX_URL)]).then(([f, m]) =>
    f ? { projects: (f as { projects?: FutureFiles['projects'] }).projects ?? [], massing: (m as { projects?: FutureFiles['massing'] } | null)?.projects ?? [] } : null,
  );
  return filesP;
}

/** 시험용 */
export function resetFutureFiles(): void {
  filesP = null;
}

export function useFutureFiles(): FutureFiles | null {
  const [files, setFiles] = useState<FutureFiles | null>(null);
  useEffect(() => {
    let alive = true;
    void loadFutureFiles().then((f) => alive && setFiles(f));
    return () => {
      alive = false;
    };
  }, []);
  return files;
}
