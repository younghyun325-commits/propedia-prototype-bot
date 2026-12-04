/**
 * DS11 T1(D579) `npm run check:keys` 표: 키 값·URL 없이 API 이름·키 이름·있음/없음·코드·뜻만, 코드 30이면 아래 확인 순서 3줄.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error — .mjs 스크립트(타입 없음)
import { BASELINE_TARGETS, CODE30_STEPS, TARGETS, codeMeaning, keyTable } from '../../scripts/datagokr-status.mjs';

const row = (code: string) => ({ title: 'API', keyName: 'DATA_GO_KR_API_KEY', hasKey: true, code, meaning: codeMeaning(code), form: '.env 값 그대로' });

describe('check:keys 표', () => {
  it('코드 뜻: 00 정상 · 30 미승인 · 22 하루 한도', () => {
    expect(codeMeaning('00')).toBe('정상');
    expect(codeMeaning('30')).toContain('미승인');
    expect(codeMeaning('22')).toContain('한도');
  });
  it('30이 있으면 확인 순서 3줄, 없으면 없음', () => {
    expect(CODE30_STEPS).toHaveLength(3);
    expect(keyTable([row('30')])).toContain(CODE30_STEPS[0]);
    expect(keyTable([row('00')])).not.toContain(CODE30_STEPS[0]);
  });
  it('표에 키 값·주소가 없다(가짜 키로 만든 주소 글이 표에 안 들어감)', () => {
    const fake = 'FAKEKEY123456';
    const t = keyTable([...BASELINE_TARGETS, ...TARGETS].map((x) => ({ ...row('00'), title: x.title })));
    expect(t).not.toContain(fake);
    expect(t).not.toMatch(/https?:\/\//);
    for (const x of [...BASELINE_TARGETS, ...TARGETS]) expect(x.url(fake)).toContain('apis.data.go.kr');
  });
  it('키 없음이면 부르지 않음 줄', () => {
    expect(keyTable([{ ...row('부르지 않음'), hasKey: false, meaning: '키 없음' }])).toContain('| 없음 |');
  });
  it('기록 문서에 키 모양 값이 없다', () => {
    const doc = fs.readFileSync('docs/data/KEY_STATUS.md', 'utf8');
    expect(doc).not.toMatch(/serviceKey=|https?:\/\/apis/);
    expect(doc).not.toMatch(/[A-Za-z0-9%+/=]{40,}/);
  });
});
