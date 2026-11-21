/**
 * P31 C 조건 칩 목록(순수 함수). 순서: 활용 방식 · 집 종류 · 평형대 · 관심 동 · 선호 조건 · 보유 자산(합계) · 대출 · 가격 기준 · 입주 시기(값이 있을 때만).
 * 출처 글자: 내가 입력 / 내가 말함 / 자료로 계산 / AI가 채움 / 기본값(아이콘과 함께 — 색만으로 나누지 않음, P39 SourceBadge 하나로 그림).
 * 테두리: user_edited이거나 confirmed면 실선, 그 밖은 점선. 잠기면 "고정".
 * P30 규제 칩(RegulationChips)과 섞지 않는다(조건 칩에는 늘 출처 표시가 있고, 규제 칩에는 없다).
 */
import { AREA_BANDS, AREA_BAND_LABEL, AREA_BAND_LOWER_M2, OFFICETEL_BAND_LABEL, type AreaBand, type OfficetelBand } from '../engine/areaBand';
import { PREFERENCES } from '../config/preferences';
import { MOVE_IN_OPTIONS, prefKey, type PrefValue } from '../engine/conditions/fields';
import type { ConditionField, ConditionProfile, Source, Via } from '../engine/conditions/types';
import { formatMan } from './money';
import { LOCKED_LABEL, SOURCE_BADGE_LABEL } from './dashCopy';
import { USE_MODE_LABEL } from './depositNotes';

/** P39 A-4 출처 이름은 SourceBadge 표(lib/dashCopy SOURCE_BADGE_LABEL) 하나를 쓴다 */
export const SOURCE_LABEL: Record<Source, string> = {
  user_edited: SOURCE_BADGE_LABEL.user_edited,
  user_stated: SOURCE_BADGE_LABEL.user_stated,
  derived: SOURCE_BADGE_LABEL.derived,
  llm_inferred: SOURCE_BADGE_LABEL.llm_inferred,
  default: SOURCE_BADGE_LABEL.default,
};
/** 질문 3개 구간에서 고른 값은 'AI 대화'가 아니라 질문 3개에서 말한 값(같은 user_stated) */
export const QUICK3_STATED_LABEL = '질문 3개에서 고름';

export const VIA_LABEL: Record<Via, string> = {
  quick3: '질문 3개',
  chip: '칩',
  detail: '자세히 입력',
  relax: '조건 넓혀 보기',
  migration: '옮김',
  ai: 'AI 대화',
  link: '링크',
};

export const LOCKED_TEXT = LOCKED_LABEL;
export const HISTORY_TITLE = '조건 바뀐 기록';

/** P39 A-4 활용 방식 이름은 USE_MODE_LABEL("매수 후 …", lib/depositNotes) 하나 — 옛 짧은 이름('전세 놓기')과 섞이지 않게 */
export const USE_LABEL: Record<string, string> = { ...USE_MODE_LABEL };
export const ASSET_LABEL: Record<string, string> = { apartment: '아파트', officetel: '오피스텔' };

export type ChipKey =
  | 'listing.use'
  | 'listing.assetTypes'
  | 'band'
  | 'conditions.dongs'
  | 'prefs'
  | 'funding.totalAssetsMan'
  | 'loan'
  | 'price.limit'
  | 'conditions.moveIn';

export interface ChipItem {
  key: ChipKey;
  /** 이 칩이 대표하는 프로필 필드(편집·자동값 되돌리기) */
  fields: string[];
  label: string;
  value: string;
  source: Source;
  /** 질문 3개에서 고른 값이면 출처 글자를 바꿈 */
  sourceText: string;
  locked: boolean;
  /** 점선(자동으로 채웠고 확인 전) */
  dashed: boolean;
  /** 대출 "아직 안 넣음 [넣기]" */
  loanPending?: boolean;
}

export interface ChipCtx {
  dongName: (bjd: string) => string;
  /** 가격 기준이 최대 매입가(아파트 실거주)인지 */
  limitTarget: 'max_purchase' | 'assets';
}

const f = (p: ConditionProfile, k: string): ConditionField | undefined => p.fields[k];
const v = <T>(p: ConditionProfile, k: string): T | null => (p.fields[k]?.value ?? null) as T | null;

function sourceTextOf(field: ConditionField | undefined, p: ConditionProfile): string {
  const s = field?.source ?? 'default';
  if (s === 'user_stated' && p.quickStart && field?.basis?.includes('질문 3개')) return QUICK3_STATED_LABEL;
  return SOURCE_LABEL[s];
}

function chip(
  p: ConditionProfile,
  key: ChipKey,
  fields: string[],
  label: string,
  value: string,
  main: ConditionField | undefined,
  extra: Partial<ChipItem> = {},
): ChipItem {
  const source = main?.source ?? 'default';
  const locked = fields.some((k) => p.fields[k]?.locked);
  const confirmed = fields.every((k) => p.fields[k]?.confirmed ?? false);
  return {
    key,
    fields,
    label,
    value,
    source,
    sourceText: sourceTextOf(main, p),
    locked,
    dashed: !(source === 'user_edited' || confirmed),
    ...extra,
  };
}

/** 선호 조건 '꼭'·'있으면 좋음' 수 */
export function prefCounts(p: ConditionProfile): { must: number; nice: number; keys: string[] } {
  let must = 0;
  let nice = 0;
  const keys: string[] = [];
  for (const it of PREFERENCES) {
    const x = v<PrefValue>(p, prefKey(it.id));
    if (!x?.selected) continue;
    keys.push(prefKey(it.id));
    if (x.level === 'nice') nice++;
    else must++;
  }
  return { must, nice, keys };
}

export function bandText(p: ConditionProfile): string {
  const types = v<string[]>(p, 'listing.assetTypes') ?? ['apartment'];
  const parts: string[] = [];
  if (types.includes('apartment'))
    parts.push((v<AreaBand[]>(p, 'regions.band') ?? []).map((b) => AREA_BAND_LABEL[b]).join('·'));
  if (types.includes('officetel'))
    parts.push((v<OfficetelBand[]>(p, 'regions.officetelBand') ?? []).map((b) => OFFICETEL_BAND_LABEL[b]).join('·'));
  return parts.filter(Boolean).join(' / ') || '자동';
}

export function loanText(p: ConditionProfile): { text: string; pending: boolean } {
  const choice = v<string>(p, 'funding.loanChoice');
  const types = v<string[]>(p, 'funding.loanTypes') ?? [];
  if (choice === 'use') {
    const t = types.length === 0 || types.includes('unknown') ? '주담대·신용' : types.map((x) => (x === 'mortgage' ? '주담대' : '신용')).join('·');
    return { text: `함께 봄(${t})`, pending: false };
  }
  if (p.quickStart?.loanWanted) return { text: '아직 안 넣음', pending: true };
  if (choice === 'none') return { text: '없이 봄', pending: false };
  return { text: '아직 안 넣음', pending: true };
}

export function buildChips(p: ConditionProfile, ctx: ChipCtx): ChipItem[] {
  const out: ChipItem[] = [];
  const use = v<string>(p, 'listing.use') ?? 'live';
  out.push(chip(p, 'listing.use', ['listing.use'], '활용 방식', USE_LABEL[use] ?? use, f(p, 'listing.use')));
  const types = v<string[]>(p, 'listing.assetTypes') ?? ['apartment'];
  out.push(
    chip(p, 'listing.assetTypes', ['listing.assetTypes'], '집 종류', types.map((t) => ASSET_LABEL[t] ?? t).join('·'), f(p, 'listing.assetTypes')),
  );
  const bandFields = [
    ...(types.includes('apartment') ? ['regions.band'] : []),
    ...(types.includes('officetel') ? ['regions.officetelBand'] : []),
  ];
  out.push(chip(p, 'band', bandFields, '평형대', bandText(p), f(p, bandFields[0] ?? 'regions.band')));
  const dongs = v<string[]>(p, 'conditions.dongs');
  out.push(
    chip(
      p,
      'conditions.dongs',
      ['conditions.dongs'],
      '관심 동',
      dongs && dongs.length ? (dongs.length <= 2 ? dongs.map(ctx.dongName).join('·') : `${ctx.dongName(dongs[0]!)} 외 ${dongs.length - 1}곳`) : '강남구 전체',
      f(p, 'conditions.dongs'),
    ),
  );
  const pc = prefCounts(p);
  const latest = pc.keys
    .map((k) => p.fields[k]!)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  out.push(
    chip(p, 'prefs', pc.keys, '선호 조건', pc.keys.length ? `꼭 ${pc.must} · 있으면 좋음 ${pc.nice}` : '없음', latest, {
      // 고른 항목이 없으면 기본값
      ...(pc.keys.length ? {} : { source: 'default' as Source, sourceText: SOURCE_LABEL.default, dashed: true, locked: false }),
    }),
  );
  const assets = v<number>(p, 'funding.totalAssetsMan');
  out.push(
    chip(p, 'funding.totalAssetsMan', ['funding.totalAssetsMan'], '보유 자산(합계)', assets === null ? '아직 안 넣음' : formatMan(assets), f(p, 'funding.totalAssetsMan')),
  );
  const loan = loanText(p);
  out.push(chip(p, 'loan', ['funding.loanChoice'], '대출', loan.text, f(p, 'funding.loanChoice'), { loanPending: loan.pending }));
  const limit = v<number>(p, 'price.limit');
  out.push(
    chip(
      p,
      'price.limit',
      ['price.limit'],
      ctx.limitTarget === 'max_purchase' ? '최대 매입가' : '필요한 내 돈 기준',
      limit === null ? '계산 전' : ctx.limitTarget === 'max_purchase' ? formatMan(limit) : `보유 자산 ${formatMan(limit)} 이내`,
      f(p, 'price.limit'),
    ),
  );
  const moveIn = v<string>(p, 'conditions.moveIn');
  if (moveIn)
    out.push(
      chip(p, 'conditions.moveIn', ['conditions.moveIn'], '입주 시기', MOVE_IN_OPTIONS.find((o) => o.value === moveIn)?.label ?? moveIn, f(p, 'conditions.moveIn')),
    );
  return out;
}

/** P32 조건 요약 한 줄(지도 범례·칩 바 요약 버튼 title): 활용 방식 · 집 종류 · 평형대 · 관심 동 · 선호 조건 · 가격 기준 */
export function chipLine(chips: readonly ChipItem[]): string {
  const keys: ChipKey[] = ['listing.use', 'listing.assetTypes', 'band', 'conditions.dongs', 'prefs', 'price.limit'];
  return keys
    .map((k) => chips.find((c) => c.key === k))
    .filter((c): c is ChipItem => !!c && !(c.key === 'prefs' && c.value === '없음'))
    .map((c) => (c.key === 'prefs' ? `선호 조건 ${c.value}` : c.key === 'price.limit' ? `${c.label} ${c.value}` : c.value))
    .join(' · ');
}

/** "조건 n개 · 고정 m개" */
export function chipSummary(chips: readonly ChipItem[]): string {
  return `조건 ${chips.length}개 · ${LOCKED_TEXT} ${chips.filter((c) => c.locked).length}개`;
}

/** 출처 문장("이 값은 어디서 왔나요?") */
export function sourceSentence(c: ChipItem): string {
  switch (c.source) {
    case 'user_edited':
      return '내가 직접 넣거나 고른 값이에요. 자동 계산이 바꾸지 않아요.';
    case 'user_stated':
      return c.sourceText === QUICK3_STATED_LABEL
        ? '질문 3개에서 고른 값이에요. 칩에서 고칠 수 있어요.'
        : 'AI 대화에서 내가 말한 값이에요. 칩에서 고칠 수 있어요.';
    case 'derived':
      return '내가 넣은 다른 값과 자료로 계산한 값이에요. 바탕 값이 바뀌면 다시 계산해요.';
    case 'llm_inferred':
      return 'AI가 대화에서 짐작한 값이에요. 확인하고 고쳐 주세요.';
    default:
      return '처음 정해 둔 값이에요. 바꾸면 그 값으로 계산해요.';
  }
}

/** 이력·제안 줄의 값 글(필드마다) */
export function fieldValueText(key: string, value: unknown, dongName: (b: string) => string): string {
  if (value === null || value === undefined) return '없음';
  if (key === 'listing.use') return USE_LABEL[String(value)] ?? String(value);
  if (key === 'listing.assetTypes' && Array.isArray(value)) return value.map((t) => ASSET_LABEL[t] ?? t).join('·');
  if (key === 'regions.band' && Array.isArray(value)) return value.map((b) => AREA_BAND_LABEL[b as AreaBand] ?? b).join('·');
  if (key === 'regions.officetelBand' && Array.isArray(value))
    return value.map((b) => OFFICETEL_BAND_LABEL[b as OfficetelBand] ?? b).join('·');
  if (key === 'conditions.dongs' && Array.isArray(value)) return value.length ? value.map(dongName).join('·') : '강남구 전체';
  if (key === 'conditions.moveIn') return MOVE_IN_OPTIONS.find((o) => o.value === value)?.label ?? String(value);
  if (key === 'funding.loanChoice') return value === 'use' ? '대출 함께 봄' : '대출 없이 봄';
  if (key.startsWith('pref.') && typeof value === 'object') {
    const x = value as PrefValue;
    return x.selected ? (x.level === 'nice' ? '있으면 좋음' : '꼭') : '고르지 않음';
  }
  if (typeof value === 'number') return formatMan(value);
  if (Array.isArray(value)) return value.join('·');
  return String(value);
}

/** 평형대 ㎡ 범위 글(areaBand.ts 경계에서 계산, 숫자를 코드에 쓰지 않음) */
export function bandM2Text(i: number): string {
  const b = AREA_BANDS[i]!;
  const lo = AREA_BAND_LOWER_M2[b];
  const next = AREA_BANDS[i + 1];
  const hi = next ? AREA_BAND_LOWER_M2[next] : null;
  if (lo === 0 && hi !== null) return `전용 ${hi}㎡ 미만`;
  return hi === null ? `전용 ${lo}㎡ 이상` : `전용 ${lo}~${hi}㎡`;
}


/** 편집 창 위치(칩 아래, 아래 자리가 모자라면 위, 화면 안) */
export function popoverPos(anchor: HTMLElement | null): { top: number; left: number; width: number; maxH: number } {
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  const width = Math.min(380, vw - 16);
  const r = anchor?.getBoundingClientRect();
  const below = r ? r.bottom + 6 : 80;
  const room = vh - below - 8;
  const top = r && room < 260 && r.top > 300 ? Math.max(8, r.top - Math.min(480, r.top - 16) - 6) : below;
  const left = Math.max(8, Math.min(r ? r.left : 16, vw - width - 8));
  return { top, left, width, maxH: Math.max(200, vh - top - 8) };
}

