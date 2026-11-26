/**
 * P55 D189 유형 칩 설명(data/rules/type-lenses.yaml → npm run build:persona-rules → public/data/type-lenses.json) 형식.
 * 숫자 없음, 모두 확인 전(H-57 검사 대상). 출처 도메인은 persona-rules와 같은 허용 목록(SOURCE_DOMAINS) + auction_card만 courtauction.go.kr.
 */
import { z } from 'zod';
import { PersonaSourceSchema, sourceDomainOk } from './personaRules';

export const TYPE_LENS_TEXT_IDS = ['outside_land_permit', 'in_redevelopment', 'officetel_only', 'auction_card'] as const;
export type TypeLensTextId = (typeof TYPE_LENS_TEXT_IDS)[number];

/** 경매 안내 카드 링크(주소만 — 어떤 값도 붙이지 않음, D188) */
export const COURT_AUCTION_URL = 'https://www.courtauction.go.kr';
const AUCTION_DOMAIN = 'courtauction.go.kr';

/** auction_card만 법원경매정보 도메인을 더 허용 */
export function lensSourceOk(id: string, url: string): boolean {
  if (sourceDomainOk(url)) return true;
  if (id !== 'auction_card') return false;
  try {
    const h = new URL(url).hostname.toLowerCase();
    return (h === AUCTION_DOMAIN || h.endsWith(`.${AUCTION_DOMAIN}`)) && url.startsWith('https://');
  } catch {
    return false;
  }
}

const Day = /^\d{4}-\d{2}-\d{2}$/;
export const TypeLensEntrySchema = z.strictObject({
  id: z.string().min(1),
  text: z.string().min(1),
  sources: z.array(PersonaSourceSchema),
  found_on: z.string().regex(Day).nullable(),
  verified: z.boolean(),
  checked_on: z.string().nullable(),
});
export const TypeLensesSchema = z.strictObject({ version: z.literal(1), lenses: z.array(TypeLensEntrySchema) });
export type TypeLensesYaml = z.infer<typeof TypeLensesSchema>;

export const TypeLensesFileSchema = z.strictObject({
  source: z.literal('data/rules/type-lenses.yaml'),
  version: z.literal(1),
  lenses: z.array(TypeLensEntrySchema),
});
export type TypeLensesFile = z.infer<typeof TypeLensesFileSchema>;
