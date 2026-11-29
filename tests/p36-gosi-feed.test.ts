// P36 D-3 고시 피드 연결: 기존 10건 그대로, 고시 번호 중복 제거, project_ids 연결, 지도 피드 합치기
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import YAML from 'yaml';
import { GosiFileSchema } from '../src/data/gosi';
import { mergeInboxFeed, type FeedItem } from '../src/features/map/api/map';
import { inboxFeedFile, mergeInboxIntoGosi, normGosiNo } from '../scripts/future/gosiFeed';
import { InboxSchema, type InboxEntry } from '../scripts/future/schema';
import { fixtureText } from './helpers/futureFixture';

const GOSI_FILE = path.join(process.cwd(), 'public', 'data', 'gangnam', 'gosi.json');
const gosiText = fs.readFileSync(GOSI_FILE, 'utf8');
const gosi = GosiFileSchema.parse(JSON.parse(gosiText));
const inbox = InboxSchema.parse(YAML.parse(fixtureText('gosi-inbox.yaml')));
const mapFeed = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'map', 'feed.json'), 'utf8')) as { as_of: string; total: number; items: FeedItem[] };

// P38 0-E: 실제 등록함에 고시 3건(은마 2·도곡개포한신 1)이 들어가 커밋된 gosi.json 뒤에 DI- 문서 3건이 붙었다(기존 2건은 고시 번호가 D1·D9와 같아 넣지 않음).
// 아래 검사는 등록함 문서를 뺀 원래 10건(base)을 기준으로 한다.
const realInbox = InboxSchema.parse(YAML.parse(fs.readFileSync(path.join(process.cwd(), 'data-src', 'manual', 'gosi-inbox.yaml'), 'utf8')));
const base = mergeInboxIntoGosi(gosi, []).file;

describe('P36 gosi.json에 등록함 고시 덧붙이기', () => {
  it('지금 gosi.json = 기존 10건 + 등록함 3건(P38 0-E)', () => {
    const orig = gosi.documents.filter((d) => d.origin !== 'inbox');
    expect(orig).toHaveLength(10); // 고정 의도: 옮겨 온 고시 문서 10건(P8) 회귀 값 — HARDCODED_COUNTS.md §6
    expect(orig.map((d) => d.doc_id).sort()).toEqual(['D1', 'D10', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9']);
    expect(orig.every((d) => d.origin === undefined && d.project_ids === undefined)).toBe(true);
    expect(gosi.documents.filter((d) => d.origin === 'inbox').map((d) => d.doc_id)).toEqual(['DI-seoul-2025-655', 'DI-gn-2026-80', 'DI-seoul-2026-169']);
    expect(base.documents).toEqual(orig);
  });
  it('실제 등록함으로 다시 합쳐도 파일이 한 글자도 바뀌지 않는다', () => {
    const r = mergeInboxIntoGosi(gosi, realInbox);
    expect(r.file).toBe(gosi);
    expect(`${JSON.stringify(r.file)}\n`).toBe(gosiText);
    expect(mergeInboxIntoGosi(base, []).file).toBe(base);
  });
  it('기존 10건 내용은 그대로, 등록함 문서는 뒤에 DI-<id>·origin·project_ids', () => {
    const r = mergeInboxIntoGosi(base, inbox);
    expect(r.file.documents.slice(0, 10)).toEqual(base.documents);
    const added = r.file.documents.slice(10);
    expect(added.map((d) => [d.doc_id, d.origin, d.project_ids, d.gosi_no])).toEqual([
      ['DI-fixture-g-001', 'inbox', ['fixture-sample'], '가상 고시 제0000-001호'],
      ['DI-fixture-g-002', 'inbox', ['fixture-dongs'], '가상 인가 고시 제0000-002호'],
    ]);
    expect(GosiFileSchema.safeParse(r.file).success).toBe(true);
    // 그 밖의 칸(항목·사업·단지 연결·link_basis)은 그대로
    expect({ ...r.file, documents: [] }).toEqual({ ...base, documents: [] });
    expect(r.file.complex_links.map((l) => l.link_basis)).toEqual(base.complex_links.map((l) => l.link_basis));
  });
  it('여러 번 돌려도 같다(이전 등록함 문서를 지우고 다시 넣음)', () => {
    const once = mergeInboxIntoGosi(base, inbox).file;
    const twice = mergeInboxIntoGosi(once, inbox).file;
    expect(twice).toBe(once);
    expect(mergeInboxIntoGosi(once, []).file.documents).toEqual(base.documents);
  });
  it('고시 번호(공백 무시)가 기존 문서·등록함 앞 항목과 같으면 넣지 않고 센다', () => {
    const existing = gosi.documents.find((d) => d.gosi_no)!;
    const dup: InboxEntry[] = [
      { ...inbox[0]!, id: 'dup-a', gosi_no: existing.gosi_no!.replace(/ /g, '  ') },
      inbox[1]!,
      { ...inbox[1]!, id: 'dup-b' },
    ];
    const r = mergeInboxIntoGosi(gosi, dup);
    expect(r.file.documents).toHaveLength(11); // 고정 의도: 10건 + 시험 고시 1건 — HARDCODED_COUNTS.md §6
    expect(r.merge.duplicates.map((d) => [d.id, d.with])).toEqual([
      ['dup-a', existing.doc_id],
      ['dup-b', `등록함 ${inbox[1]!.id}`],
    ]);
    expect(normGosiNo(' 강남구  고시 ')).toBe('강남구고시');
  });
  it('import:gosi도 같은 함수로 등록함 문서를 덧붙인다', () => {
    expect(fs.readFileSync(path.join(process.cwd(), 'scripts', 'import-gosi.ts'), 'utf8')).toMatch(/mergeInboxIntoGosi\(res\.file, inbox\)/);
  });
});

describe('P36 지도 고시 피드에 등록함 항목', () => {
  const existing = [...gosi.documents.map((d) => ({ label: d.doc_id, gosi_no: d.gosi_no })), ...mapFeed.items.map((i) => ({ label: i.doc_id, gosi_no: i.gosi_no }))];
  it('피드 항목 형식(project_ids·원문 주소, 기한·선택 대상 없음)', () => {
    const f = inboxFeedFile(inbox, existing).file;
    expect(f.items.map((i) => [i.doc_id, i.kind_label, i.project_ids, i.source_url, i.sel, i.deadline])).toEqual([
      ['DI-fixture-g-002', '인가 고시', ['fixture-dongs'], 'https://example.invalid/fixture/g-002', null, null],
      ['DI-fixture-g-001', '결정 고시', ['fixture-sample'], 'https://example.invalid/fixture/g-001', null, null],
    ]);
  });
  it('지도 피드와 합치면 원래 10건은 그대로 남고 날짜 최신순, 같은 고시 번호는 한 번만', () => {
    const extra = inboxFeedFile(inbox, existing).file.items;
    const m = mergeInboxFeed(mapFeed, extra);
    expect(m.total).toBe(mapFeed.total + 2);
    expect(m.items.filter((i) => !i.origin)).toEqual(expect.arrayContaining(mapFeed.items));
    expect(m.items.filter((i) => !i.origin)).toHaveLength(mapFeed.items.length);
    for (let k = 1; k < m.items.length; k++) expect(m.items[k - 1]!.published_at >= m.items[k]!.published_at).toBe(true);
    expect(mergeInboxFeed(mapFeed, [])).toBe(mapFeed);
    const same = { ...extra[0]!, gosi_no: mapFeed.items.find((i) => i.gosi_no)!.gosi_no };
    expect(mergeInboxFeed(mapFeed, [same])).toBe(mapFeed);
  });
  it('커밋된 등록함 피드 파일은 P38 0-E 고시 3건(지도 피드·gosi.json과 고시 번호가 겹치는 2건은 뺌)', () => {
    const f = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'gangnam', 'gosi-feed-inbox.json'), 'utf8')) as { items: { doc_id: string }[] };
    expect(f.items.map((i) => i.doc_id).sort()).toEqual(['DI-gn-2026-80', 'DI-seoul-2025-655', 'DI-seoul-2026-169']);
  });
});
