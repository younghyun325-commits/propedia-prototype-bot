/**
 * A05-1 D `/list` 자료와 계산. 단지 마스터는 들어올 때 한 번(loadListupData — 첫 화면 묶음 밖), 통근 파일은 확인된 목적지 하나만.
 * 돈: 확인된 돈 칸으로 lib/useListupMoney → lib/listupMoney `computeListupMoney`(/profile 최대 매입가 카드·review:listup과 같은 함수, 금리·상품 자료를 받은 뒤 — A06-0 D301). 계산: listupRun(엔진 그대로) — 프로필·보조 기준·켠 조건이 바뀔 때만.
 * 네트워크는 같은 출처 정적 파일뿐. 개인 조건 값을 주소·로그에 넣지 않는다.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useIntakeView } from '../../lib/intakeStore';
import { useListupMoneyCalc } from '../../lib/useListupMoney';
import { listupRun } from '../../engine/listup/run';
import type { ListupCondId, ListupData, ListupMoney, ListupResult, SecondaryKey } from '../../engine/listup/types';
import type { IntakeFields } from '../../domain/intakeStored';
import { loadListupData, masterLoader } from './loadListupData';

export type ListupLoad = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: ListupData };

/** 마스터(+ 통근 파일) 받기. 실패하면 retry로 다시 */
export function useListupData(hubId: string | null): { load: ListupLoad; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const key = `${hubId ?? ''}|${attempt}`;
  // 받은 결과는 그때의 열쇠와 함께 — 열쇠가 바뀌면(목적지·다시 시도) 다시 받는 동안 loading
  const [got, setGot] = useState<{ key: string; load: ListupLoad } | null>(null);
  useEffect(() => {
    let alive = true;
    loadListupData({ hubId }).then(
      (data) => alive && setGot({ key, load: { status: 'ready', data } }),
      () => alive && setGot({ key, load: { status: 'error' } }),
    );
    return () => {
      alive = false;
    };
  }, [hubId, key]);
  const load: ListupLoad = got && got.key === key ? got.load : { status: 'loading' };
  const retry = useCallback(() => {
    masterLoader.reset();
    setAttempt((n) => n + 1);
  }, []);
  return { load, retry };
}

/** 확인된 칸 수 · 확인 안 된 칸 수(값이 있는 것만) */
export function confirmCounts(fields: IntakeFields): { confirmed: number; unconfirmed: number } {
  const xs = Object.values(fields).filter((f) => f && f.value !== null && f.value !== undefined);
  return { confirmed: xs.filter((f) => f!.confirmed).length, unconfirmed: xs.filter((f) => !f!.confirmed).length };
}

/** 확인된 돈 칸 → 최대 매입가 구간(규칙·금리·상품을 받는 동안 undefined) — lib/useListupMoney(= /profile 카드와 같은 함수) */
export function useListupMoney(fields: IntakeFields): ListupMoney | null | undefined {
  const calc = useListupMoneyCalc(fields);
  return calc === undefined ? undefined : (calc?.money ?? null);
}

export function useListupView() {
  const { fields } = useIntakeView();
  const commute = fields.commute;
  const hubId = commute?.confirmed && commute.value && 'hubId' in commute.value ? commute.value.hubId : null;
  const { load, retry } = useListupData(hubId);
  const money = useListupMoney(fields);
  return { fields, load, retry, money };
}

/** 엔진 실행(메모). 완화 제안은 지금 열린 탭(tab) 기준(A06-0 A-3 relaxScope) */
export function useListupResult(
  fields: IntakeFields,
  money: ListupMoney | null | undefined,
  data: ListupData | null,
  secondary: SecondaryKey | null,
  enable: readonly ListupCondId[],
  tab?: 'apt' | 'officetel',
): ListupResult | null {
  const enableKey = [...enable].sort().join(',');
  return useMemo(() => {
    if (!data || money === undefined) return null;
    return listupRun({ fields, money }, data, { secondary: secondary ?? undefined, enable: enableKey ? (enableKey.split(',') as ListupCondId[]) : [], relaxScope: { basis: 'known_fit', type: tab } });
  }, [fields, money, data, secondary, enableKey, tab]);
}
