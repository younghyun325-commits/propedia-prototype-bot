/**
 * P55 D185 유형 칩 3개 판정(순수). P47 선호 조건 칩과 같은 세 값 pass · fail · unknown이고, 신호등·충족률 반영은 fit.ts가 P47 칩과 같은 자리·같은 규칙으로 한다.
 * 새로 계산하지 않고 P54 규칙의 해당 여부를 그대로 쓴다:
 *  - outside_land_permit(토지거래허가구역 밖): 신호등 규제 입력의 토지거래허가 상태(P30 landPermitStatus — countData regulationOfFor가 넘김)
 *      not-applies → 맞음 · applies → 안 맞음 · unknown·자료 없음 → 판단 못 함. (P54 reg_land_permit이 "해당"인 단지 = applies + unknown)
 *  - in_redevelopment(정비사업 진행 단지): 단지 대표점이 계획 사업 구역 안(P54 reg_redevelopment와 같은 planOutlook → redevelopmentOf, countData가 id 묶음으로 넘김)
 *      안 → 맞음 · 밖 → 안 맞음 · 대표점이나 사업 자료 없음 → 판단 못 함.
 *  - officetel_only(오피스텔): 집 종류 officetel → 맞음 · apartment → 안 맞음(유형 값이 없는 단지는 없음).
 * 오피스텔이 업무용인지 주거용인지는 이 자료로 알 수 없다(판정하지 않음).
 */
export const TYPE_LENS_IDS = ['outside_land_permit', 'in_redevelopment', 'officetel_only'] as const;
export type TypeLensId = (typeof TYPE_LENS_IDS)[number];
export const isTypeLensId = (id: string): id is TypeLensId => (TYPE_LENS_IDS as readonly string[]).includes(id);

export type TypeLensResult = 'pass' | 'fail' | 'unknown';
export type LandPermitState = 'applies' | 'not-applies' | 'unknown';

/** 판정 자료(없으면 그 칩은 판단 못 함) */
export interface TypeLensData {
  /** 계획 사업 구역 안에 대표점이 있는 단지 id */
  redevelopment: ReadonlySet<string> | null;
  /** 대표점이 있는 단지 id(없는 단지는 정비사업을 판단 못 함) */
  pointIds: ReadonlySet<string> | null;
}

export interface TypeLensInput {
  assetType: 'apartment' | 'officetel';
  /** 신호등 규제 입력의 토지거래허가 상태(없으면 null) */
  landPermit: LandPermitState | null;
}

export function judgeTypeLens(id: TypeLensId, complexId: string, x: TypeLensInput, data: TypeLensData | null | undefined): TypeLensResult {
  switch (id) {
    case 'officetel_only':
      return x.assetType === 'officetel' ? 'pass' : 'fail';
    case 'outside_land_permit':
      return x.landPermit === 'not-applies' ? 'pass' : x.landPermit === 'applies' ? 'fail' : 'unknown';
    case 'in_redevelopment': {
      if (!data?.redevelopment || !data.pointIds?.has(complexId)) return 'unknown';
      return data.redevelopment.has(complexId) ? 'pass' : 'fail';
    }
  }
}

/** 판정 줄 사실 문장(숫자 없음) */
export function typeLensText(id: TypeLensId, r: TypeLensResult): string {
  if (r === 'unknown')
    return id === 'outside_land_permit' ? '토지거래허가 대상인지 자료로 확인하지 못했어요' : id === 'in_redevelopment' ? '단지 위치나 사업 자료가 없어 확인하지 못했어요' : '집 종류를 확인하지 못했어요';
  switch (id) {
    case 'outside_land_permit':
      return r === 'pass' ? '토지거래허가 대상이 아니에요' : '토지거래허가 대상이에요';
    case 'in_redevelopment':
      return r === 'pass' ? '계획 사업 구역 안에 있어요' : '계획 사업 구역 밖이에요';
    case 'officetel_only':
      return r === 'pass' ? '오피스텔이에요' : '오피스텔이 아니에요';
  }
}

export const TYPE_LENS_SOURCE: Readonly<Record<TypeLensId, string>> = {
  outside_land_permit: '규제 지정 정보(regulations.json)와 아파트 단지 필지',
  in_redevelopment: '계획 사업 자료(future-projects.json)와 단지 대표점',
  officetel_only: '단지 목록(아파트·오피스텔)',
};
