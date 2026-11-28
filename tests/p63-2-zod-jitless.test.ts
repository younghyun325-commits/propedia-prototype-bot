/**
 * P63-2 결정 C(D258): 앱 엔트리가 켜는 zod jitless — zod가 `new Function`을 부르지 않는다(막는 CSP 준비).
 * 검증 결과가 같은지는 테스트 전체가 같은 설정(tests/setup.ts)으로 돌아 확인한다.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import '../src/lib/zodJitless';

describe('P63-2 zod jitless', () => {
  it('엔트리 맨 처음에 켠다(다른 import보다 먼저)', () => {
    const main = readFileSync('src/main.tsx', 'utf8');
    const firstImport = main.split('\n').find((l) => l.startsWith('import '));
    expect(firstImport).toBe("import './lib/zodJitless';");
  });

  it('검사할 때 Function을 만들지 않고 결과는 그대로', async () => {
    const real = globalThis.Function;
    let made = 0;
    globalThis.Function = new Proxy(real, {
      construct(t, args) {
        made++;
        return Reflect.construct(t, args);
      },
      apply(t, self, args) {
        made++;
        return Reflect.apply(t, self, args);
      },
    });
    try {
      const { z } = await import('zod');
      expect(z.config().jitless).toBe(true);
      const S = z.object({ a: z.number().int(), b: z.string().min(1), c: z.array(z.object({ d: z.boolean() })).optional() });
      expect(S.safeParse({ a: 1, b: 'x', c: [{ d: true }] }).success).toBe(true);
      expect(S.safeParse({ a: 1.5, b: '' }).success).toBe(false);
      const bad = S.safeParse({ a: 'x', b: 'y' });
      expect(bad.success).toBe(false);
      expect(made).toBe(0);
    } finally {
      globalThis.Function = real;
    }
  });
});
