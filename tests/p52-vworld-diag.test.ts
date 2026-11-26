/**
 * P52 D174 vworld:diag 분류·결론(가짜 응답, 네트워크 없음): 결론 문장 6가지가 표대로, 여러 조건이면 위쪽, 키 값은 출력에 없음, 같은 키면 한 번만 시험.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CONCLUSIONS, classifyLocal, conclusion, DOMAIN_VARIANTS, formatReport, KEY_NOTE, keyEntries, maskKey, runLocal, runRemote, TRIES, UNMATCHED_MARK, UNMATCHED_TEXT,
  type DiagFetch, type LocalCell, type RemoteRow, type Res,
} from '../scripts/map/vworldDiag';

const ROOT = path.resolve(__dirname, '..');
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);
const enc = (s: string) => new TextEncoder().encode(s);
const res = (status: number, contentType: string, body: Uint8Array, headers: Record<string, string> = {}): Res => ({ status, contentType, body, header: (n) => headers[n] ?? null });
const XML_INCORRECT = enc('<ServiceExceptionReport><ServiceException code="INCORRECT_KEY"/></ServiceExceptionReport>');
const XML_DOMAIN = enc('<ServiceExceptionReport><ServiceException code="INCORRECT_KEY">등록되지 않은 도메인</ServiceException></ServiceExceptionReport>');
const noSleep = async () => {};

const cell = (domain: string, target: 'wms' | 'data', ok: number): LocalCell => ({ keyLabel: '키 A', domain, target, ok, tries: 3, outcomes: [] });
const allCells = (f: (d: string, t: 'wms' | 'data') => number) => DOMAIN_VARIANTS.flatMap((d) => (['wms', 'data'] as const).map((t) => cell(d, t, f(d, t))));
const remote = (ok: boolean): RemoteRow[] => [
  ...['용도지역', '지구단위계획구역', '지적도'].map((n) => ({ what: n, kind: 'wms' as const, ok, status: ok ? '200' : '502', hint: ok ? '-' : 'incorrect_key', region: 'icn1', domainSource: 'origin' })),
  { what: '필지', kind: 'parcel', ok, status: '200', hint: '-', region: 'icn1', domainSource: 'origin' },
];
const HTTPS = (d: string) => d.startsWith('https://');

describe('P52 vworld:diag 결론', () => {
  it('① 운영 WMS 3/3 → "운영 중계가 정상입니다."(로컬이 모두 실패여도 위쪽)', () => {
    expect(conclusion(allCells(() => 0), remote(true))).toBe(CONCLUSIONS.remoteOk);
    expect(CONCLUSIONS.remoteOk).toBe('운영 중계가 정상입니다.');
  });
  it('② 로컬 https 변형 성공 + 운영 실패', () => {
    expect(conclusion(allCells((d) => (HTTPS(d) ? 3 : 0)), remote(false))).toBe(CONCLUSIONS.localOnly);
    expect(CONCLUSIONS.localOnly).toBe('키는 로컬에서 되지만 운영에서 안 됩니다. Vercel 환경 변수의 키나 VWORLD_DOMAIN을 확인하세요.');
  });
  it('③ 스킴 없는 변형만 3/3, https 변형 0/3', () => {
    expect(conclusion(allCells((d) => (d === 'propedia-prototype-mcp.vercel.app' ? 3 : 0)), remote(false))).toBe(CONCLUSIONS.noScheme);
    expect(CONCLUSIONS.noScheme).toBe('등록 주소는 스킴 없이 적힌 것으로 보입니다. VWORLD_DOMAIN을 스킴 없는 값으로 두는 것을 검토하세요.');
  });
  it('④ 같은 조합이 1/3·2/3처럼 섞임', () => {
    expect(conclusion(allCells((d, t) => (d === 'localhost' && t === 'wms' ? 2 : 0)), remote(false))).toBe(CONCLUSIONS.mixed);
    expect(CONCLUSIONS.mixed).toBe('결과가 섞입니다. 서비스 URL 변경이 아직 고르게 반영되지 않았을 수 있습니다. 몇 시간 뒤 다시 돌리세요.');
  });
  it('⑤ WMS는 성공, 데이터 API는 모든 변형 실패', () => {
    expect(conclusion(allCells((d, t) => (t === 'wms' && d === 'localhost' ? 3 : 0)), remote(false))).toBe(CONCLUSIONS.dataOnly);
    expect(CONCLUSIONS.dataOnly).toBe('두 API 중 2D 데이터 API만 실패합니다. 키의 활용 API에 2D데이터 API가 켜져 있는지 확인하세요.');
  });
  it('⑥ 로컬 모든 조합 0', () => {
    expect(conclusion(allCells(() => 0), remote(false))).toBe(CONCLUSIONS.allFail);
    expect(conclusion([], remote(false))).toBe(CONCLUSIONS.allFail);
    expect(CONCLUSIONS.allFail).toBe('어느 조합도 되지 않습니다. 키 상태(만료·정지)를 확인하세요.');
  });
  // P53 D178(고친 이유: P52 첫 실행이 정해진 6가지 어디에도 맞지 않아 대체 문장이 나왔다 — 두 줄을 끼워 넣고 대체 문장을 표시 문장으로)
  const remoteWith = (wms: [boolean, boolean, boolean], parcel: boolean): RemoteRow[] => [
    ...['용도지역', '지구단위계획구역', '지적도'].map((n, i) => ({ what: n, kind: 'wms' as const, ok: wms[i]!, status: wms[i] ? '200' : '502', hint: wms[i] ? '-' : 'incorrect_key', region: 'icn1', domainSource: 'env' })),
    { what: '필지', kind: 'parcel', ok: parcel, status: parcel ? '200 · ok' : '200 · unavailable', hint: '-', region: 'icn1', domainSource: 'env' },
  ];
  it('P53 운영 중계 일부만(WMS 1/3·2/3, 또는 WMS 3/3인데 필지만 실패) → "일부만 됩니다", "정상"보다 아래', () => {
    expect(CONCLUSIONS.remotePartial).toBe('운영 중계가 일부만 됩니다. 서비스 URL 변경이 아직 고르게 반영되지 않았을 수 있습니다. 몇 분~몇 시간 뒤 다시 돌리세요.');
    expect(conclusion(allCells(() => 0), remoteWith([true, false, true], true))).toBe(CONCLUSIONS.remotePartial);
    expect(conclusion(allCells(() => 0), remoteWith([true, false, false], false))).toBe(CONCLUSIONS.remotePartial);
    expect(conclusion(allCells(() => 0), remoteWith([true, true, true], false))).toBe(CONCLUSIONS.remotePartial);
    expect(conclusion(allCells(() => 0), remoteWith([true, true, true], true))).toBe(CONCLUSIONS.remoteOk);
    // P52 첫 실행 장면: 로컬 localhost만 3/3 + 운영 WMS 2/3 + 필지 ok → 일부만(위쪽)
    expect(conclusion(allCells((d) => (d === 'localhost' ? 3 : 0)), remoteWith([true, false, true], true))).toBe(CONCLUSIONS.remotePartial);
  });
  it('P53 로컬 키는 localhost에서만(운영 주소 변형 3개 모두 0/3, 운영 실패) → "localhost에서만 됩니다", "섞입니다"보다 아래', () => {
    expect(CONCLUSIONS.localhostOnly).toBe('로컬 키는 localhost에서만 됩니다. 로컬 .env의 키와 Vercel의 키가 다른 키일 수 있습니다. 운영 확인은 운영 중계 결과를 보세요.');
    expect(conclusion(allCells((d) => (d === 'localhost' ? 3 : 0)), remote(false))).toBe(CONCLUSIONS.localhostOnly);
    // localhost가 섞이면 "섞입니다"가 위쪽
    expect(conclusion(allCells((d) => (d === 'localhost' ? 2 : 0)), remote(false))).toBe(CONCLUSIONS.mixed);
  });
  it('P53 어느 경우에도 맞지 않으면 "(정해진 경우에 맞지 않음)" + 표를 보라는 문장(대체 문장 없음)', () => {
    // localhost는 2D 데이터만 3/3, 나머지 0 — 정해진 8가지 어디에도 맞지 않음
    const r = conclusion(allCells((d, t) => (d === 'localhost' && t === 'data' ? 3 : 0)), remote(false));
    expect(r).toBe(UNMATCHED_TEXT);
    expect(r.startsWith(UNMATCHED_MARK)).toBe(true);
    expect(r).toContain('위 표의 조합별 결과를 보고 판단하세요.');
    expect(Object.values(CONCLUSIONS)).not.toContain(r);
    expect(KEY_NOTE).toBe('로컬 키는 이 PC의 .env 값입니다. 운영 키는 Vercel 환경 변수 값이라 다를 수 있습니다.');
  });
  it('위쪽 우선: https 성공 + 섞임이 같이 있으면 ②, 스킴 없는 3/3 + 섞임이면 ③, WMS만 섞이고 데이터 0이면 ④', () => {
    expect(conclusion(allCells((d, t) => (HTTPS(d) && t === 'wms' ? 3 : d === 'localhost' ? 1 : 0)), remote(false))).toBe(CONCLUSIONS.localOnly);
    expect(conclusion(allCells((d) => (d === 'propedia-prototype-mcp.vercel.app' ? 3 : d === 'localhost' ? 2 : 0)), remote(false))).toBe(CONCLUSIONS.noScheme);
    expect(conclusion(allCells((d, t) => (t === 'wms' && d === 'localhost' ? 1 : 0)), remote(false))).toBe(CONCLUSIONS.mixed);
  });
});

describe('P52 vworld:diag 분류·실행', () => {
  it('브이월드 직접 응답 → 결과(P51S hint 규칙)', () => {
    expect(classifyLocal('wms', res(200, 'image/png', PNG))).toBe('ok');
    expect(classifyLocal('wms', res(200, 'application/xml', XML_INCORRECT))).toBe('incorrect_key');
    // P51S 순서: 도메인 문구가 있으면 domain_not_registered가 먼저
    expect(classifyLocal('wms', res(200, 'application/xml', XML_DOMAIN))).toBe('domain_not_registered');
    expect(classifyLocal('data', res(200, 'application/json', enc('{"response":{"status":"OK"}}')))).toBe('ok');
    expect(classifyLocal('data', res(200, 'application/json', enc('{"response":{"status":"NOT_FOUND"}}')))).toBe('ok');
    expect(classifyLocal('data', res(200, 'application/json', enc('{"response":{"status":"ERROR","error":{"code":"INCORRECT_KEY"}}}')))).toBe('incorrect_key');
  });
  it('같은 키면 한 번만 시험(4 도메인 × 2 대상 × 3번 = 24번), 다르면 키마다(48번), 키 값은 앞 4글자만', async () => {
    const same = keyEntries('ABCDEFGH-1234', 'ABCDEFGH-1234');
    expect(same).toHaveLength(1);
    expect(same[0]!.label).toContain('같은 키');
    expect(same[0]!.label).toContain(maskKey('ABCDEFGH-1234'));
    expect(same[0]!.label).not.toContain('ABCDEFGH-1234');
    expect(keyEntries('AAAA-1111', 'BBBB-2222').map((k) => k.label.slice(0, 3))).toEqual(['키 A', '키 B']);
    expect(keyEntries(null, '')).toEqual([]);
    let n = 0;
    const f: DiagFetch = async (url) => {
      n++;
      return url.includes('/req/wms') ? res(200, 'image/png', PNG) : res(200, 'application/json', enc('{"response":{"status":"OK"}}'));
    };
    const cells = await runLocal(same, f, noSleep);
    expect(n).toBe(DOMAIN_VARIANTS.length * 2 * TRIES);
    expect(cells.every((c) => c.ok === 3)).toBe(true);
    n = 0;
    await runLocal(keyEntries('AAAA-1111', 'BBBB-2222'), f, noSleep);
    expect(n).toBe(48);
  });
  it('요청 사이 300ms 쉼(첫 요청 앞은 쉬지 않음)', async () => {
    const waits: number[] = [];
    await runLocal(keyEntries('AAAA-1111', 'AAAA-1111'), async () => res(200, 'image/png', PNG), async (ms) => void waits.push(ms));
    expect(waits).toHaveLength(DOMAIN_VARIANTS.length * 2 * TRIES - 1);
    expect(new Set(waits)).toEqual(new Set([300]));
  });
  it('운영 중계: 상태·hint·지역·domain 출처를 적는다', async () => {
    const rows = await runRemote(
      'https://site.test',
      async (url) =>
        url.includes('/api/wms')
          ? res(502, 'application/json', enc('{"reason":"domain_not_registered"}'), { 'x-propedia-upstream-hint': 'incorrect_key', 'x-propedia-region': 'icn1', 'x-propedia-domain-source': 'origin' })
          : res(200, 'application/json', enc('{"status":"unavailable"}'), { 'x-propedia-region': 'icn1', 'x-propedia-domain-source': 'origin' }),
      noSleep,
    );
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatchObject({ kind: 'wms', ok: false, status: '502', hint: 'incorrect_key', region: 'icn1', domainSource: 'origin' });
    expect(rows[3]).toMatchObject({ kind: 'parcel', ok: false, status: '200 · unavailable' });
  });
  it('출력에 키 값이 없다', async () => {
    const KEY = 'SECRETKEY-998877';
    const keys = keyEntries(KEY, KEY);
    const cells = await runLocal(keys, async (url) => res(200, 'application/xml', enc(`<ServiceException code="INCORRECT_KEY">${url}</ServiceException>`)), noSleep);
    const text = formatReport(cells, remote(false), 'https://site.test');
    expect(text).not.toContain(KEY);
    expect(text).toContain('SECR…');
    // P53 D178: 맨 아래 줄은 키 안내(로컬 .env ↔ Vercel 환경 변수)로 바뀌어 결론 줄은 그 위(빈 줄 앞)에 있다
    expect(text.split('\n')).toContain(`결론: ${CONCLUSIONS.allFail}`);
    expect(text.split('\n').at(-1)).toBe(KEY_NOTE);
  });
  it('verify·자동 반복에 넣지 않는다(package.json 명령만)', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['vworld:diag']).toBe('tsx scripts/map/vworldDiag.ts');
    for (const [k, v] of Object.entries(pkg.scripts)) if (k !== 'vworld:diag') expect(v, k).not.toContain('vworld:diag');
    expect(fs.readFileSync(path.join(ROOT, 'scripts/verify.ts'), 'utf8')).not.toContain('vworld');
  });
});
