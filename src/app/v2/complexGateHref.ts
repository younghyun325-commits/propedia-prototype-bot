/** 옛 단지 상세 주소 id → 새 상세 주소(순수 — ComplexGate·시험이 같이 씀) */
import { fromUrlId, toUrlId } from '../../domain/complexId';

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;

export function newDetailHref(param: string): string {
  const cx = fromUrlId(param);
  const u = ID_RE.test(cx) ? toUrlId(cx) : null;
  return `/list?c=${encodeURIComponent(u ?? '-')}&d=1`;
}
