// P36 B-4 조감도 권리 기록 검사(이미지 파일은 만들지 않고 파일 이름 목록만 넘긴다)
import { describe, expect, it } from 'vitest';
import { validateFuture } from '../scripts/future/validate';
import { fixtureInput } from './helpers/futureFixture';

const R = 'renderings.yaml';
const errs = (f: (t: string) => string, files: string[] = []) => validateFuture(fixtureInput({ edit: { [R]: f }, renderingFiles: files })).errors.join('\n');

describe('P36 조감도 권리', () => {
  it('가상 기록(link_only, 이미지 없음) 통과', () => {
    expect(errs((t) => t)).toBe('');
  });
  it('link_only인데 이미지가 있으면 실패', () => {
    expect(errs((t) => t.replace('image: null', 'image: public/renderings/a.webp'), ['a.webp'])).toMatch(/link_only인데 이미지\(image\)가 있어요/);
  });
  it('permission인데 허락 기록이 비면 실패', () => {
    expect(errs((t) => t.replace('rights: link_only', 'rights: permission'))).toMatch(/permission인데 허락 기록/);
    expect(
      errs((t) => t.replace('rights: link_only', 'rights: permission').replace('permission: null', 'permission: { by: 조합, on: 2026-02-01, scope: null, proof_file: null }')),
    ).toMatch(/허락 기록\(누가·언제·범위·증빙 파일 경로\)이 비었어요/);
    expect(
      errs(
        (t) =>
          t
            .replace('rights: link_only', 'rights: permission')
            .replace('permission: null', 'permission: { by: 조합, on: 2026-02-01, scope: 웹 화면, proof_file: data-src/manual/permissions/x.pdf }')
            .replace('image: null', 'image: public/renderings/a.webp'),
        ['a.webp'],
      ),
    ).toBe('');
  });
  it('목록에 없는 이미지 파일이 public/renderings/에 있으면 실패', () => {
    expect(errs((t) => t, ['stray.jpg'])).toMatch(/public\/renderings\/stray\.jpg: renderings\.yaml에 없는 이미지 파일/);
  });
  it('없는 사업(project)을 가리키면 실패', () => {
    expect(errs((t) => t.replace('project: fixture-sample', 'project: fixture-none'))).toMatch(/project fixture-none가 미래 사업 파일에 없어요/);
  });
  it('사업 파일이 없는 조감도 id를 가리키면 실패', () => {
    const r = validateFuture(fixtureInput({ edit: { 'fixture-sample.yaml': (t) => t.replace('renderings: [fixture-r-1]', 'renderings: [fixture-r-9]') } }));
    expect(r.errors.join('\n')).toMatch(/조감도 fixture-r-9가 renderings\.yaml에 없어요/);
  });
});
