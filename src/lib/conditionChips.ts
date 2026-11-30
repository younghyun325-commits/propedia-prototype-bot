/**
 * P31 C 조건 칩 목록(순수 함수). 순서: 활용 방식 · 집 종류 · 평형대 · 관심 동 · 선호 조건 · 보유 자산(합계) · 대출 · 가격 기준 · 입주 시기(값이 있을 때만).
 * 출처 글자: P40 0-C 5가지(내가 고름 / 내가 말함 / AI가 추론 / 답에서 정함 / 기본값, 아이콘과 함께 — SourceBadge 하나로 그림).
 * 항목 이름·값 이름은 domain/conditionForm 하나(P40 C-1). 테두리: user이거나 confirmed면 실선, 그 밖은 점선. 잠기면 "고정".
 * P30 규제 칩(RegulationChips)과 섞지 않는다(조건 칩에는 늘 출처 표시가 있고, 규제 칩에는 없다).
 */
import { AREA_BANDS, AREA_BAND_LOWER_M2, type AreaBand, type OfficetelBand } from '../engine/areaBand';
import { PREFERENCES } from '../config/preferences';
import { prefKey, type PrefValue } from '../engine/conditions/fields';
import type { ConditionField, ConditionProfile, Source, Via } from '../engine/conditions/types';
import { formatMan } from './money';
import { LOCKED_LABEL, SOURCE_BADGE_LABEL, SOURCE_EXPLAIN } from './dashCopy';
import { EMPTY_TEXT, NOT_APPLICABLE_TEXT, PREF_CHIP_LABEL, PREF_LEVEL_LABEL, conditionDef, conditionLabel } from '../domain/conditionForm';

/** P39 A-4·P40 출처 이름은 SourceBadge 표(lib/dashCopy SOURCE_BADGE_LABEL) 하나를 쓴다 */
export const SOURCE_LABEL: Record<Source, string> = { ...SOURCE_BADGE_LABEL };

/** 선택지 값 → 화면 이름(conditionForm valueLabels, 없으면 값 그대로) */
const vl = (key: string, value: string): string => conditionDef(key)?.valueLabels?.[value] ?? value;

export const VIA_LABEL: Record<Via, string> = {
  quick3: '질문 3개',
  chip: '칩',
  detail: '자세히 입력',
  relax: '조건 넓혀 보기',
  migration: '옮김',
  ai: 'AI 대화',
  link: '링크',
  popup: '빈 칸 질문',
  panel: '내 조건',
  purpose: '목적',
  intake: '새 집찾기 조건',
};

export const LOCKED_TEXT = LOCKED_LABEL;
export const HISTORY_TITLE = '조건 바뀐 기록';

/** P39 A-4 활용 방식 이름은 USE_MODE_LABEL("매수 후 …") 하나 — P40부터 conditionForm valueLabels에서 읽는다 */
export const USE_LABEL: Record<string, string> = { ...conditionDef('listing.use')!.valueLabels };
export const ASSET_LABEL: Record<string, string> = { ...conditionDef('listing.assetTypes')!.valueLabels };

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

function sourceTextOf(field: ConditionField | undefined): string {
  return SOURCE_LABEL[field?.source ?? 'default'];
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
    sourceText: sourceTextOf(main),
    locked,
    dashed: !(source === 'user' || confirmed),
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
    parts.push((v<AreaBand[]>(p, 'regions.band') ?? []).map((b) => vl('regions.band', b)).join('·'));
  if (types.includes('officetel'))
    parts.push((v<OfficetelBand[]>(p, 'regions.officetelBand') ?? []).map((b) => vl('regions.officetelBand', b)).join('·'));
  return parts.filter(Boolean).join(' / ') || '자동';
}

export function loanText(p: ConditionProfile): { text: string; pending: boolean } {
  const choice = v<string>(p, 'funding.loanChoice');
  const types = v<string[]>(p, 'funding.loanTypes') ?? [];
  // P40 값 이름은 conditionForm valueLabels 하나('대출도 봄'·'대출 없이 봄'), 대출 종류는 괄호 안에
  if (choice === 'use') {
    const t = types.filter((x) => x !== 'unknown').map((x) => vl('funding.loanTypes', x)).join('·');
    return { text: t ? `${vl('funding.loanChoice', 'use')}(${t})` : vl('funding.loanChoice', 'use'), pending: false };
  }
  if (p.quickStart?.loanWanted) return { text: '아직 안 넣음', pending: true };
  if (choice === 'none') return { text: vl('funding.loanChoice', 'none'), pending: false };
  return { text: EMPTY_TEXT, pending: true };
}

export function buildChips(p: ConditionProfile, ctx: ChipCtx): ChipItem[] {
  const out: ChipItem[] = [];
  const use = v<string>(p, 'listing.use') ?? 'live';
  out.push(chip(p, 'listing.use', ['listing.use'], conditionLabel('listing.use'), USE_LABEL[use] ?? use, f(p, 'listing.use')));
  const types = v<string[]>(p, 'listing.assetTypes') ?? ['apartment'];
  out.push(
    chip(p, 'listing.assetTypes', ['listing.assetTypes'], conditionLabel('listing.assetTypes'), types.map((t) => ASSET_LABEL[t] ?? t).join('·'), f(p, 'listing.assetTypes')),
  );
  const bandFields = [
    ...(types.includes('apartment') ? ['regions.band'] : []),
    ...(types.includes('officetel') ? ['regions.officetelBand'] : []),
  ];
  // 평형대 칩은 아파트 평형대·오피스텔 면적을 합친 묶음 칩(이름은 평형대 항목 이름)
  out.push(chip(p, 'band', bandFields, conditionLabel('regions.band'), bandText(p), f(p, bandFields[0] ?? 'regions.band')));
  const dongs = v<string[]>(p, 'conditions.dongs');
  out.push(
    chip(
      p,
      'conditions.dongs',
      ['conditions.dongs'],
      conditionLabel('conditions.dongs'),
      dongs && dongs.length ? (dongs.length <= 2 ? dongs.map(ctx.dongName).join('·') : `${ctx.dongName(dongs[0]!)} 외 ${dongs.length - 1}곳`) : '강남구 전체',
      f(p, 'conditions.dongs'),
    ),
  );
  const pc = prefCounts(p);
  const latest = pc.keys
    .map((k) => p.fields[k]!)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  out.push(
    chip(p, 'prefs', pc.keys, PREF_CHIP_LABEL, pc.keys.length ? `${PREF_LEVEL_LABEL.must} ${pc.must} · ${PREF_LEVEL_LABEL.nice} ${pc.nice}` : '없음', latest, {
      // 고른 항목이 없으면 기본값
      ...(pc.keys.length ? {} : { source: 'default' as Source, sourceText: SOURCE_LABEL.default, dashed: true, locked: false }),
    }),
  );
  const assets = v<number>(p, 'funding.totalAssetsMan');
  out.push(
    chip(p, 'funding.totalAssetsMan', ['funding.totalAssetsMan'], conditionLabel('funding.totalAssetsMan'), assets === null ? EMPTY_TEXT : formatMan(assets), f(p, 'funding.totalAssetsMan')),
  );
  const loan = loanText(p);
  out.push(chip(p, 'loan', ['funding.loanChoice'], conditionLabel('funding.loanChoice'), loan.text, f(p, 'funding.loanChoice'), { loanPending: loan.pending }));
  const limit = v<number>(p, 'price.limit');
  out.push(chip(p, 'price.limit', ['price.limit'], conditionLabel('price.limit'), limitValueText(limit, ctx.limitTarget), f(p, 'price.limit')));
  const moveIn = v<string>(p, 'conditions.moveIn');
  if (moveIn)
    out.push(chip(p, 'conditions.moveIn', ['conditions.moveIn'], conditionLabel('conditions.moveIn'), vl('conditions.moveIn', moveIn), f(p, 'conditions.moveIn')));
  return out;
}

/**
 * P40 가격 기준 값 글: 이름은 '가격 기준' 하나(conditionForm), 무엇과 비교하는지는 값 글에.
 * (P31~P39 칩 이름이 '최대 매입가'·'필요한 내 돈 기준'으로 바뀌던 것을 하나로)
 */
export function limitValueText(limit: number | null, target: ChipCtx['limitTarget']): string {
  if (limit === null) return '계산 전';
  return target === 'max_purchase' ? `최대 매입가 ${formatMan(limit)}` : `보유 자산 ${formatMan(limit)} 이내`;
}

/** P32 조건 요약 한 줄(지도 범례·칩 바 요약 버튼 title): 활용 방식 · 집 종류 · 평형대 · 관심 동 · 선호 조건 · 가격 기준 */
export function chipLine(chips: readonly ChipItem[]): string {
  const keys: ChipKey[] = ['listing.use', 'listing.assetTypes', 'band', 'conditions.dongs', 'prefs', 'price.limit'];
  return keys
    .map((k) => chips.find((c) => c.key === k))
    .filter((c): c is ChipItem => !!c && !(c.key === 'prefs' && c.value === '없음'))
    .map((c) => (c.key === 'prefs' ? `${PREF_CHIP_LABEL} ${c.value}` : c.value))
    .join(' · ');
}

/** "조건 n개 · 고정 m개" */
export function chipSummary(chips: readonly ChipItem[]): string {
  return `조건 ${chips.length}개 · ${LOCKED_TEXT} ${chips.filter((c) => c.locked).length}개`;
}

/** 출처 문장("이 값은 어디서 왔나요?") */
export function sourceSentence(c: ChipItem): string {
  return SOURCE_EXPLAIN[c.source];
}

/**
 * 값 글(필드마다, 이력·제안 줄·내 조건 패널). 이름은 conditionForm valueLabels 하나.
 * 빈 칸은 "비어 있어요", 규칙표가 정한 '해당 없음'은 opts.na.
 */
export function fieldValueText(key: string, value: unknown, dongName: (b: string) => string, opts: { na?: boolean } = {}): string {
  if (opts.na) return NOT_APPLICABLE_TEXT;
  if (value === null || value === undefined) return EMPTY_TEXT;
  if (key === 'conditions.dongs' && Array.isArray(value)) return value.length ? value.map(dongName).join('·') : '강남구 전체';
  if (key.startsWith('pref.') && typeof value === 'object') {
    const x = value as PrefValue;
    return x.selected ? (x.level === 'nice' ? PREF_LEVEL_LABEL.nice : PREF_LEVEL_LABEL.must) : PREF_LEVEL_LABEL.off;
  }
  if (Array.isArray(value)) return value.map((x) => vl(key, String(x))).join('·');
  if (typeof value === 'number') return formatMan(value);
  return vl(key, String(value));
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

