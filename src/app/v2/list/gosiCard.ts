/**
 * DS10 S6(D534) 지도 고시·사업 구역을 눌렀을 때 작은 카드(이름 · 기간 · `원문 ↗` · 닫기) — DOM으로 만들어 MapLibre 팝업에 넣는다(redevCard와 같은 방식).
 *  - 원문 링크는 그 고시 문서의 공식 주소(gosi-plain.json docs[].source_url, .go.kr만)일 때만, 새 창.
 *  - 공식 주소가 없고 원문 쪽 그림(/data/pages — 고시 원문 바이트 그대로, P45 D106)이 있으면 `/pro` 근거 창처럼 카드 안에서 그 쪽을 펼쳐 본다(새 디자인).
 *  문서 정보·쪽 목록은 카드를 처음 열 때 한 번 받는다(같은 출처 정적 파일, 지도 처음 요청 0).
 */
import { plainZoning as Z } from '../../../copy/plainZoning';
import { isOfficialUrl } from '../../../domain/officialUrl';
import { shortGosiLabel } from '../../../domain/officialDocs';

/** 지도 구역 칸(propedia_regulations·propedia_projects properties에서 ListMap이 고른 것) */
export interface GosiCardProps {
  name?: string;
  kind?: string;
  from?: string | null;
  to?: string | null;
  doc?: string | null;
  page?: number | null;
}

interface DocsFile {
  docs: { doc_id: string; title: string; short_title?: string; source_url: string | null }[];
}
interface PagesFile {
  pages: { doc_id: string; page: number; path: string }[];
}
let docsP: Promise<DocsFile | null> | null = null;
let pagesP: Promise<PagesFile | null> | null = null;
const getJson = <T>(u: string): Promise<T | null> =>
  fetch(u)
    .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
    .catch(() => null);
/** 시험용 */
export function resetGosiCardCache(): void {
  docsP = pagesP = null;
}

/** 지도 고시·사업 구역 자료(/pro 지도와 같은 고시 도면 정합 — 같은 출처 정적 파일) */
export const GOSI_FILES = ['/data/map/layers/propedia_regulations.geojson', '/data/map/layers/propedia_projects.geojson'] as const;

type GeoIn = { features?: { geometry: unknown; properties: Record<string, unknown> }[] } | null;
/** 고시 도면 자료 → 지도 칸(종류·이름·짧은 라벨·기간 또는 고시일·문서·쪽) */
export function gosiFeatures(files: readonly GeoIn[]): { type: 'FeatureCollection'; features: { type: 'Feature'; geometry: unknown; properties: Record<string, unknown> }[] } {
  const features = files.flatMap((g) =>
    (g?.features ?? []).map((f) => {
      const p = f.properties;
      const sp = parseSourcePage(p.source_page);
      const doc = Array.isArray(p.doc_ids) && typeof p.doc_ids[0] === 'string' ? (p.doc_ids[0] as string) : sp.doc;
      const kind = p.kind === 'project' ? 'project' : 'regulation';
      const name = String(p.name ?? '');
      return {
        type: 'Feature' as const,
        geometry: f.geometry,
        properties: {
          kind,
          name,
          lbl: shortGosiLabel({ kind, name, short_name: typeof p.short_name === 'string' ? p.short_name : null }),
          from: (kind === 'project' ? p.as_of : p.effective_from) ?? null,
          to: kind === 'project' ? null : (p.effective_to ?? null),
          doc,
          page: sp.doc === doc ? sp.page : null,
        },
      };
    }),
  );
  return { type: 'FeatureCollection', features };
}

/** "D10 p03" → { doc: 'D10', page: 3 } */
export function parseSourcePage(s: unknown): { doc: string | null; page: number | null } {
  const m = typeof s === 'string' ? /^(\S+)\s+p0*(\d+)$/.exec(s.trim()) : null;
  return m ? { doc: m[1]!, page: Number(m[2]) } : { doc: null, page: null };
}

export function gosiCardEl(p: GosiCardProps, onClose: () => void): HTMLElement {
  const el = document.createElement('div');
  el.className = 'v2l-redev-card v2l-gosi-card';
  el.setAttribute('data-testid', 'v2l-gosi-card');
  const name = document.createElement('p');
  name.className = 'v2l-redev-card__name';
  name.setAttribute('data-role', 'name');
  name.textContent = p.name ?? '';
  const line = document.createElement('p');
  line.className = 'v2l-redev-card__line';
  line.setAttribute('data-testid', 'v2l-gosi-period');
  line.textContent = p.kind === 'project' ? Z.gosi.noticed(p.from ?? null) : Z.gosi.period(p.from ?? null, p.to ?? null);
  const acts = document.createElement('div');
  acts.className = 'v2l-gosi-card__acts';
  el.append(name, line, acts);
  if (p.doc) {
    docsP ??= getJson<DocsFile>('/data/gangnam/gosi-plain.json');
    pagesP ??= getJson<PagesFile>('/data/pages/manifest.json');
    void Promise.all([docsP, pagesP]).then(([docs, pages]) => {
      const d = docs?.docs.find((x) => x.doc_id === p.doc);
      if (d && isOfficialUrl(d.source_url)) {
        const a = document.createElement('a');
        a.className = 'v2l-redev-card__link';
        a.href = d.source_url!;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.referrerPolicy = 'no-referrer';
        a.setAttribute('data-testid', 'v2l-gosi-official');
        a.textContent = `${Z.redev.official} ↗`;
        acts.prepend(a);
        return;
      }
      const path = pages?.pages.find((x) => x.doc_id === p.doc && x.page === p.page)?.path;
      if (!path) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'v2l-redev-card__link';
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('data-testid', 'v2l-gosi-preview');
      btn.textContent = Z.gosi.preview;
      // 그림은 처음 펼칠 때 만든다(빈 img를 미리 두면 화면 검사가 "그림 못 불러옴"으로 셈 — 받기도 펼칠 때만)
      let img: HTMLImageElement | null = null;
      btn.addEventListener('click', () => {
        if (!img) {
          img = document.createElement('img');
          img.className = 'v2l-gosi-card__page';
          img.alt = Z.gosi.previewAlt(d?.short_title ?? p.name ?? '', p.page ?? 0);
          img.hidden = true;
          img.src = path;
          el.append(img);
        }
        const open = img.hidden;
        img.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? Z.gosi.previewClose : Z.gosi.preview;
      });
      acts.prepend(btn);
    });
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'v2l-redev-card__close';
  close.setAttribute('data-testid', 'v2l-gosi-close');
  close.textContent = Z.redev.close;
  close.addEventListener('click', onClose);
  acts.append(close);
  return el;
}
