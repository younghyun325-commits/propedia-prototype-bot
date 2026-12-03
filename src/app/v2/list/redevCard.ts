/**
 * DS5-4 C 지도 '개발 계획' 구역·점을 눌렀을 때 작은 카드(이름 · 종류 · 단계 · 날짜 · 공식 자료 링크 · 닫기) — DOM으로 만들어 MapLibre 팝업에 넣는다.
 * 링크는 허용 도메인(domain/officialUrl — .go.kr)일 때만, 새 창. 닫기는 누름 칸 44px(listV2.css).
 */
import { plainZoning as Z } from '../../../copy/plainZoning';
import { isOfficialUrl } from '../../../domain/officialUrl';

/** 지도 구역 카드 칸(build:redev redevGeoJson의 properties) */
export interface RedevCardProps {
  name?: string;
  kind?: string;
  stage?: string | null;
  date?: string | null;
  url?: string | null;
}

export function redevCardEl(p: RedevCardProps, onClose: () => void): HTMLElement {
  const el = document.createElement('div');
  el.className = 'v2l-redev-card';
  el.setAttribute('data-testid', 'v2l-redev-card');
  const name = document.createElement('p');
  name.className = 'v2l-redev-card__name';
  name.setAttribute('data-role', 'name');
  name.textContent = p.name ?? '';
  const line = document.createElement('p');
  line.className = 'v2l-redev-card__line';
  line.textContent = `${p.kind ?? ''} · ${Z.redev.mapCard(p.stage ?? null, p.date ?? null)}`;
  el.append(name, line);
  if (isOfficialUrl(p.url ?? null)) {
    const a = document.createElement('a');
    a.className = 'v2l-redev-card__link';
    a.href = p.url!;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = `${Z.redev.official} ↗`;
    el.append(a);
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'v2l-redev-card__close';
  close.textContent = Z.redev.close;
  close.addEventListener('click', onClose);
  el.append(close);
  return el;
}
