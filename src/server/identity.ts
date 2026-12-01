/**
 * P00-4(A13) 로그인 계정의 연결 정보 → 테스터 판정용 값. 카카오는 `auth.identities.provider_id`만 쓴다.
 * Supabase Auth API의 identity 객체에서 provider_id는 `id` 칸이다(identity_id는 따로 있는 UUID).
 * user_metadata.sub·identity_data.sub 같은 다른 칸은 읽지 않는다(바뀌면 시험이 실패 — tests/a13/p00-auth).
 */
export interface IdentityLike {
  provider?: unknown;
  id?: unknown;
}

export interface AuthIdentity {
  provider: string;
  sub: string;
}

/** 순수: identities 배열 → {provider, sub = provider_id} (모양이 틀린 항목은 버림) */
export function identitiesOf(list: readonly IdentityLike[] | null | undefined): AuthIdentity[] {
  return (list ?? []).flatMap((i) => (typeof i?.provider === 'string' && typeof i.id === 'string' && i.id ? [{ provider: i.provider, sub: i.id }] : []));
}

/** 순수: 카카오 provider_id 목록(testers.kakao_sub와 비교할 값) */
export const kakaoSubsOf = (identities: readonly AuthIdentity[]): string[] => identities.filter((i) => i.provider === 'kakao').map((i) => i.sub);
