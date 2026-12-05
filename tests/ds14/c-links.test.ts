import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOC_ONLY_HOSTS, EXTERNAL_LINK_HOSTS, externalLinkOk } from '../../src/config/externalLinks';
import { PUB_COPY } from '../../src/app/v2/list/pubModel';
import { isOfficialUrl } from '../../src/domain/officialUrl';

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(f)) out.push(p);
  }
  return out;
}

describe('DS14-C 링크 허용 목록(D632)', () => {
  it('공시가격 알리미·홈택스가 허용 목록에 있다', () => {
    expect(EXTERNAL_LINK_HOSTS).toContain('www.realtyprice.kr');
    expect(EXTERNAL_LINK_HOSTS).toContain('www.hometax.go.kr');
    expect(externalLinkOk(PUB_COPY.openSiteUrl)).toBe(true);
    expect(externalLinkOk(PUB_COPY.officetelUrl)).toBe(true);
    expect(externalLinkOk('http://www.realtyprice.kr')).toBe(false);
    expect(externalLinkOk('https://realtyprice.example.com')).toBe(false);
  });

  it('고시 자료 허용 목록(isOfficialUrl, MCP 묶음 안 — 바꾸지 않음)은 .go.kr만 · 화면 허용 목록은 비슷한 다른 주소를 버린다', () => {
    expect(isOfficialUrl('https://www.hometax.go.kr')).toBe(true);
    expect(externalLinkOk('https://realtyprice.kr.evil.com')).toBe(false);
    expect(externalLinkOk('https://cafe.naver.com/x')).toBe(false);
  });

  it('새 화면 코드의 https 주소는 모두 허용 호스트다', () => {
    const allowed = new Set<string>([...EXTERNAL_LINK_HOSTS, ...DOC_ONLY_HOSTS]);
    const bad: string[] = [];
    for (const dir of ['src/app', 'src/copy', 'src/content']) {
      for (const f of walk(dir)) {
        for (const m of readFileSync(f, 'utf8').matchAll(/https:\/\/([a-zA-Z0-9.-]+)/g)) {
          if (!allowed.has(m[1]!)) bad.push(`${f}: ${m[1]}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});
