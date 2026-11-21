// P36 B-3 고시 등록함 형식, 해시가 다르면 멈춤, gosi:fetch가 PDF 아닌 응답을 저장하지 않음(네트워크는 가짜)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import YAML from 'yaml';
import { fetchGosiPdf, FETCH_RETRY_WAIT_MS, type FetchLike } from '../scripts/future/fetchPdf';
import { runGosiFetch } from '../scripts/future/gosi-fetch';
import { futurePaths } from '../scripts/future/io';
import { InboxSchema } from '../scripts/future/schema';
import { validateFuture } from '../scripts/future/validate';
import { fixtureInput, fixtureText } from './helpers/futureFixture';

const res = (status: number, body: string | Uint8Array, ct: string | null = 'application/pdf') => ({
  status,
  headers: { get: (n: string) => (n.toLowerCase() === 'content-type' ? ct : null) },
  arrayBuffer: async () => {
    const u = typeof body === 'string' ? new TextEncoder().encode(body) : body;
    return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;
  },
});
const PDF = '%PDF-1.4\n%fake\n';

describe('P36 등록함 형식', () => {
  it('가상 등록함 통과, 실제 등록함은 P37 A-3에서 옮긴 2건 + P38 0-E 대표 사업 고시 3건', () => {
    expect(InboxSchema.parse(YAML.parse(fixtureText('gosi-inbox.yaml'))).map((x) => x.id)).toEqual(['fixture-g-001', 'fixture-g-002']);
    const real = futurePaths(process.cwd()).inbox; // 사람이 쓰는 작은 등록함(P37: 지금 지도 사업 2곳, P38: 은마 2·도곡개포한신 1)
    expect(InboxSchema.parse(YAML.parse(fs.readFileSync(real, 'utf8'))).map((x) => x.id)).toEqual([
      'gn-2026-2347',
      'gn-2026-1034',
      'seoul-2025-655',
      'gn-2026-80',
      'seoul-2026-169',
    ]);
  });
  it('pdf_file은 data-src/raw/gosi/ 아래, issuer·kind는 목록 안, id 겹침은 실패', () => {
    const bad = (f: (t: string) => string) => validateFuture(fixtureInput({ edit: { 'gosi-inbox.yaml': f } })).errors.join('\n');
    expect(bad((t) => t.replace('pdf_file: data-src/raw/gosi/fixture-g-001.pdf', 'pdf_file: public/a.pdf'))).toMatch(/pdf_file/);
    expect(bad((t) => t.replace('issuer: 서울특별시', 'issuer: 서울시'))).toMatch(/issuer/);
    expect(bad((t) => t.replace('kind: 결정고시', 'kind: 공고'))).toMatch(/kind/);
    expect(bad((t) => t.replace('id: fixture-g-002', 'id: fixture-g-001'))).toMatch(/id fixture-g-001가 겹쳐요/);
  });
  it('같은 고시 번호는 경고(피드에는 한 번만)', () => {
    const r = validateFuture(fixtureInput({ edit: { 'gosi-inbox.yaml': (t) => t.replace('가상 인가 고시 제0000-002호\n  date', '가상 고시 제0000-001호\n  date') } }));
    expect(r.warnings.join('\n')).toMatch(/고시 번호가 fixture-g-001와 같아요/);
  });
});

describe('P36 gosi:fetch(가짜 네트워크)', () => {
  const noSleep = async () => {};
  it('PDF면 받는다', async () => {
    const r = await fetchGosiPdf('https://example.invalid/a.pdf', async () => res(200, PDF), noSleep);
    expect(r.ok).toBe(true);
  });
  it('HTML·파일 머리가 %PDF-가 아니면 저장하지 않는다', async () => {
    expect(await fetchGosiPdf('u', async () => res(200, '<html>목록</html>', 'text/html; charset=utf-8'), noSleep)).toEqual({ ok: false, reason: 'PDF가 아니에요(Content-Type text/html; charset=utf-8)' });
    expect(await fetchGosiPdf('u', async () => res(200, 'PK\u0003\u0004', 'application/octet-stream'), noSleep)).toEqual({ ok: false, reason: 'PDF가 아니에요(파일 머리가 %PDF-가 아님)' });
  });
  it('다른 주소로 넘기면 따라가지 않는다(redirect manual)', async () => {
    const seen: string[] = [];
    const r = await fetchGosiPdf('u', async (_u, init) => (seen.push(init.redirect), res(302, '')), noSleep);
    expect(seen).toEqual(['manual']);
    expect(r).toMatchObject({ ok: false });
  });
  it('서버 오류면 1초 이상 쉬고 한 번만 다시', async () => {
    const waits: number[] = [];
    let n = 0;
    const r = await fetchGosiPdf('u', async () => (++n, res(503, '')), async (ms) => void waits.push(ms));
    expect(n).toBe(2);
    expect(waits).toEqual([FETCH_RETRY_WAIT_MS]);
    expect(FETCH_RETRY_WAIT_MS).toBeGreaterThanOrEqual(1000);
    expect(r).toMatchObject({ ok: false });
  });

  let tmp = '';
  afterEach(() => {
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
    tmp = '';
  });
  const tempRoot = () => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p36-inbox-'));
    const inbox = futurePaths(tmp).inbox;
    fs.mkdirSync(path.dirname(inbox), { recursive: true });
    fs.writeFileSync(inbox, fixtureText('gosi-inbox.yaml'));
    return tmp;
  };
  it('runGosiFetch: PDF가 아니면 파일을 만들지 않고 직접 넣으라고 안내', async () => {
    const root = tempRoot();
    const f: FetchLike = async () => res(200, '<html></html>', 'text/html');
    const r = await runGosiFetch(root, 'fixture-g-002', f);
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/직접 내려받아/);
    expect(fs.existsSync(path.join(root, 'data-src', 'raw', 'gosi', 'fixture-g-002.pdf'))).toBe(false);
  });
  it('runGosiFetch: pdf_url 하나만 받아 pdf_file에 저장, pdf_url이 없으면 받지 않음', async () => {
    const root = tempRoot();
    const urls: string[] = [];
    const r = await runGosiFetch(root, 'fixture-g-002', async (u) => (urls.push(u), res(200, PDF)));
    expect(r.ok).toBe(true);
    expect(urls).toEqual(['https://example.invalid/fixture/g-002.pdf']);
    expect(fs.readFileSync(path.join(root, 'data-src', 'raw', 'gosi', 'fixture-g-002.pdf'), 'utf8')).toBe(PDF);
    expect((await runGosiFetch(root, 'fixture-g-001', async () => res(200, PDF))).message).toMatch(/pdf_url\(파일 직링크\)이 없어요/);
  });
});
