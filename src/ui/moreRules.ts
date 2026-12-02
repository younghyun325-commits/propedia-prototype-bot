/** DS1 더보기(MoreRow) 개조식 규칙 — 최대 3줄, 줄마다 25자 이하(공백 제외). copy:budget(src/copy/check.ts)과 같은 숫자. 순수 함수. */
import { MORE_MAX_BULLETS, MORE_MAX_BULLET_CHARS, countChars } from './tokens';

/** 지키지 못한 것 목록(비면 통과) */
export function moreBulletProblems(bullets: readonly string[]): string[] {
  const out: string[] = [];
  if (bullets.length > MORE_MAX_BULLETS) out.push(`개조식 ${bullets.length}줄 — ${MORE_MAX_BULLETS}줄 이하`);
  bullets.forEach((b, i) => {
    const n = countChars(b);
    if (n > MORE_MAX_BULLET_CHARS) out.push(`${i + 1}번째 줄 ${n}자 — ${MORE_MAX_BULLET_CHARS}자 이하: ${b}`);
  });
  return out;
}
