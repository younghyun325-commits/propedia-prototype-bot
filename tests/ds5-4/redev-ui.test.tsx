/**
 * DS5-4 B·C 개발 계획 박스·카드 배지·지도 레이어 — 문구 금지어, 단계 설명 길이, 박스 상태 넷(이 단지 사업 · 근처만 · 없음 · 위치 모름 · 단계 확인 불가),
 * 레이어 기본값(투자 기준이면 켬) · 지도 구역 카드(공식 링크 허용 도메인만).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { plainZoning as Z } from '../../src/copy/plainZoning';

/** DS5-4 B 개발 계획 박스·지도 카드에 쓰면 안 되는 말(평가·예측). 화면 문구 파일에 이 말이 글자로 있으면 금지어 검사(estimate-p61)에 걸려 목록은 시험 쪽에 둔다. */
const REDEV_BANNED: readonly string[] = ['호재', '수혜', '기대', '오를', '상승 예상', '완공 예정'];
import { plainList as L } from '../../src/copy/plainList';
import { countChars } from '../../src/ui/tokens';
import { REDEV_STAGES } from '../../src/domain/redevelopmentStages';
import { redevView } from '../../src/app/v2/list/redevView';
import RedevBox from '../../src/app/v2/list/RedevBox';
import { redevCardEl } from '../../src/app/v2/list/redevCard';
import { DEFAULT_LAYERS, LIST_LAYERS, layerDefaults } from '../../src/app/v2/list/listV2Model';
import { BANNED_WORDS } from '../../src/copy/glossary';
import type { ComplexFactsFile } from '../../src/engine/facts/types';

const ROOT = path.resolve(__dirname, '../..');
const facts = (url: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/complex-facts', `${url}.json`), 'utf8')) as ComplexFactsFile;
const fake = (self: unknown, near: unknown): Pick<ComplexFactsFile, 'facts'> => ({
  facts: [
    { id: 'redev.self', value: self as never, unit: '', source: 's', as_of: '2026-06-30', status: 'ok' },
    { id: 'redev.near', value: near as never, unit: '', source: 's', as_of: '2026-06-30', status: 'ok' },
  ],
});
const wrap = (el: React.ReactElement) => render(<div data-ui="v2">{el}</div>);

describe('DS5-4 문구', () => {
  const all = JSON.stringify({ r: Z.redev, e: Z.redevStageExplain, b: L.redevBadge('재건축', '조합 설립'), t: Z.box.redev, l: L.layers.redev });
  it('평가·예측 말(호재·수혜·기대·오를·상승 예상·완공 예정)과 금지어가 없다', () => {
    for (const w of [...REDEV_BANNED, ...BANNED_WORDS]) expect(all, w).not.toContain(w);
    const names = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-src/derived/redev-projects.json'), 'utf8')) as { projects: { name: string }[] };
    for (const p of names.projects) for (const w of REDEV_BANNED) expect(p.name).not.toContain(w);
  });
  it('단계마다 설명 2문장 · 문장마다 공백 빼고 25자 이하(열린 더보기 한도) · 해요체', () => {
    for (const s of REDEV_STAGES) {
      const ex = Z.redevStageExplain[s.code];
      expect(ex, s.code).toHaveLength(2);
      for (const t of ex!) {
        expect(countChars(t), t).toBeLessThanOrEqual(25);
        expect(t).toMatch(/요\.$/);
      }
    }
  });
  it('박스 제목·공식 자료 링크 글 한도', () => {
    expect(countChars(Z.box.redev)).toBeLessThanOrEqual(12);
    expect(`${Z.redev.official} ↗`.length).toBeLessThanOrEqual(10);
  });
});

describe('DS5-4 개발 계획 박스', () => {
  it('은마: 이 단지 사업(재건축 · 건축 심의 · 2025년 2월 · 3칸) + 근처 사업 + 공식 자료 링크(새 창)', () => {
    const v = redevView(facts('kapt-A13583507'))!;
    expect(v.self?.headline).toBe('이 단지는 재건축을 추진하고 있어요');
    expect(v.self?.stageLine).toBe('건축 심의 · 2025년 2월');
    expect(v.self?.bar).toBe(3);
    wrap(<RedevBox view={v} desktop={false} />);
    expect(screen.getByTestId('v2d-redev-bar').querySelectorAll('i[data-on]')).toHaveLength(3);
    const a = screen.getByTestId('v2d-redev-official') as HTMLAnchorElement;
    expect(a.target).toBe('_blank');
    expect(a.rel).toContain('noopener');
    expect(screen.getByTestId('v2d-straight')).toBeTruthy();
    // 이 단지 사업이 있으면 근처는 2줄 먼저
    expect(screen.getByTestId('v2d-redev-near').querySelectorAll('li')).toHaveLength(2);
  });
  it('근처만 있음: 이 단지 줄 없음 · 근처 줄(이름 · 종류 · 단계 · 거리)', () => {
    const v = redevView(fake(null, [{ id: 'a', name: '개포주공5단지', kind: '재건축', stage: '공사 시작', m: 420 }]))!;
    expect(v.self).toBeNull();
    wrap(<RedevBox view={v} desktop />);
    expect(screen.getByTestId('v2d-redev-near').textContent).toContain('개포주공5단지재건축 · 공사 시작 · 420m');
  });
  it('없음: "1km 안에 진행 중인 정비사업이 없어요" 한 줄(박스는 유지)', () => {
    const v = redevView(fake(null, []))!;
    wrap(<RedevBox view={v} desktop={false} />);
    expect(screen.getByTestId('v2d-redev-empty').textContent).toBe(Z.redev.none);
  });
  it('이 단지 사업이 있는데 근처가 없으면 "다른 정비사업은 없어요"', () => {
    expect(redevView(fake({ id: 'p', name: 'x', kind: '재건축', stage_code: 'union', stage: '조합 설립', bar: 3, date: '2023-09-22', url: null }, []))!.empty).toBe(Z.redev.noneOther);
  });
  it('위치를 모르면 근처는 확인 불가 ?', () => {
    expect(redevView(fake(null, null))!.empty).toBe(Z.redev.noPoint);
  });
  it('단계 확인 불가: 막대·설명 없이 "단계 확인 불가 ?"', () => {
    const v = redevView(fake({ id: 'p', name: 'x', kind: '재건축', stage_code: null, stage: null, bar: null, date: null, url: null }, []))!;
    expect(v.self?.stageLine).toBe(Z.redev.stageUnknown);
    wrap(<RedevBox view={v} desktop={false} />);
    expect(screen.queryByTestId('v2d-redev-bar')).toBeNull();
    expect(screen.queryByTestId('v2d-redev-explain')).toBeNull();
  });
  it('공식 링크가 허용 도메인이 아니면 버튼을 만들지 않는다', () => {
    const v = redevView(fake({ id: 'p', name: 'x', kind: '재건축', stage_code: 'union', stage: '조합 설립', bar: 3, date: '2023-09-22', url: 'https://cafe.naver.com/x' }, []))!;
    expect(v.self?.url).toBeNull();
  });
  it('사실이 없으면(옛 사실 파일) 박스를 만들지 않는다', () => {
    expect(redevView({ facts: [] })).toBeNull();
  });
});

describe('DS5-4 지도 레이어·구역 카드', () => {
  it('개발 계획 레이어는 목록에 있고 기본 꺼짐, 투자 기준(세를 줄 집)이면 켬', () => {
    expect(LIST_LAYERS.some((l) => l.id === 'redev')).toBe(true);
    expect(DEFAULT_LAYERS.redev).toBe(false);
    expect(layerDefaults({}).redev).toBe(false);
    expect(layerDefaults({ use: { value: 'rent', confirmed: true } } as never).redev).toBe(true);
    expect(layerDefaults({ use: { value: 'live', confirmed: true } } as never).redev).toBe(false);
    expect(layerDefaults({ use: { value: 'rent', confirmed: false } } as never).redev).toBe(false);
  });
  it('구역 카드: 이름 · 종류 · 단계 · 날짜 · 공식 링크(허용 도메인만) · 닫기', () => {
    let closed = 0;
    const el = redevCardEl({ name: '은마아파트', kind: '재건축', stage: '건축 심의', date: '2025-02-26', url: 'https://cleanup.seoul.go.kr/cafe/x' }, () => closed++);
    expect(el.textContent).toContain('재건축 · 건축 심의 · 2025년 2월');
    expect(el.querySelector('a')?.getAttribute('target')).toBe('_blank');
    (el.querySelector('button') as HTMLButtonElement).click();
    expect(closed).toBe(1);
    const bad = redevCardEl({ name: 'x', kind: '재건축', stage: null, date: null, url: 'https://news.example.com' }, () => {});
    expect(bad.querySelector('a')).toBeNull();
    expect(bad.textContent).toContain('단계 확인 불가 ?');
  });
});
