/**
 * A09a 확인 요청 질문 id(순서 = check-questions.yaml). store 임시 저장(domain/checkDraft — 첫 화면 묶음)이 쓰는 목록이라
 * 엔진(engine/check)이 아니라 여기 둔다(첫 화면 묶음에 엔진 파일을 넣지 않음 — check:dist). engine/check/types가 다시 내보낸다.
 */
export const QUESTION_IDS = ['listing_exists', 'asking_price', 'floor', 'move_in_date', 'tenant', 'move_in_ready'] as const;
export type QuestionId = (typeof QUESTION_IDS)[number];
