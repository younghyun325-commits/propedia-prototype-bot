/**
 * P56 D193 브이월드 INCORRECT_KEY 재시도(WMS 중계·필지 조회 공용). 같은 키·같은 도메인 값으로 **같은 요청을 다시** 보낼 뿐이다(다른 키·도메인으로 바꾸지 않음).
 * - 재시도 판정은 P51S hint 분류(upstreamHint === 'incorrect_key') 그대로.
 * - 최대 2번 더(간격 300ms·700ms) = 최대 3번. 전체 시간은 재시도까지 합쳐 totalMs(8초)를 넘지 않고, 기다린 뒤 남은 시간이 1초 미만이면 다시 하지 않는다.
 * - 시계는 주입(테스트는 가짜 시계 — 실제로 기다리지 않음).
 */
export const UPSTREAM_RETRY_DELAYS_MS = [300, 700] as const;
export const UPSTREAM_RETRY_MIN_REMAINING_MS = 1000;
export const ATTEMPTS_HEADER = 'x-propedia-upstream-attempts';

export interface RetryClock {
  now(): number;
  sleep(ms: number): Promise<void>;
}
export const realClock: RetryClock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
};

/** attempt(남은 ms)를 부르고, 결과가 INCORRECT_KEY면 정해진 간격 뒤 다시. 마지막 결과와 시도 횟수 */
export async function retryIncorrectKey<T>(
  attempt: (remainingMs: number) => Promise<T>,
  isIncorrectKey: (v: T) => boolean,
  opts: { totalMs: number; clock?: RetryClock },
): Promise<{ value: T; attempts: number }> {
  const clock = opts.clock ?? realClock;
  const start = clock.now();
  const remaining = () => opts.totalMs - (clock.now() - start);
  let attempts = 0;
  for (;;) {
    attempts++;
    const value = await attempt(Math.max(0, remaining()));
    if (!isIncorrectKey(value) || attempts > UPSTREAM_RETRY_DELAYS_MS.length) return { value, attempts };
    const delay = UPSTREAM_RETRY_DELAYS_MS[attempts - 1]!;
    if (remaining() - delay < UPSTREAM_RETRY_MIN_REMAINING_MS) return { value, attempts };
    await clock.sleep(delay);
  }
}

export const attemptsHeader = (n: number): Record<string, string> => ({ [ATTEMPTS_HEADER]: String(n) });
