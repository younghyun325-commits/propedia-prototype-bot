/**
 * P20 C-2 용어 사용 현황(보고만, 문구를 바꾸지 않음). `npm run review:terms`가 REVIEW_TERMS_WRITE=1로 돌려 docs/review/TERMS.md를 쓴다.
 * 평소 npm test에서는 건너뛴다(시나리오 4 × 17화면 렌더라 느림).
 * 시나리오 1~4 × S01~S17의 본문 텍스트에서 개념 묶음별 표현의 횟수와 나온 화면을 센다. 같은 개념에 표현이 둘 이상이면 "통일 후보".
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { FLOW_ORDER, installFetch, renderReady } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { PRESETS } from '../src/dev/presets';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

beforeEach(() => {
  installFetch();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** 개념 → 찾을 표현(긴 표현을 먼저 세고 그 자리를 지워 짧은 표현과 겹치지 않게 한다) */
export const TERM_GROUPS: { concept: string; terms: string[] }[] = [
  { concept: '가격 추정', terms: ['추정 범위', '추정가', '예상가', '예상 가격', '시세', '평가액'] },
  { concept: '내 돈', terms: ['필요한 내 돈', '자기자본', '내 자본', '투입금', '현금'] },
  { concept: '대출', terms: ['대출 한도', '빌릴 수 있는 돈', '대출 가능액', '융자'] },
  { concept: '보증금', terms: ['전세 보증금', '전세금', '보증금'] },
  { concept: '단지', terms: ['단지', '아파트', '건물'] },
  { concept: '즐겨찾기', terms: ['즐겨찾기', '찜', '관심 단지', '담은'] },
  { concept: '사무소', terms: ['중개사무소', '중개업소', '부동산', '사무소'] },
  { concept: '확인 전', terms: ['확인 전', '미확인', '검증 전', '반영 안 됨'] },
  // P32 단지 조건 비교(신호등): 화면 말 4가지로 고정, 금지어(적합·부적합·추천 단지·유망·사세요)는 wording.ts가 막음
  // P46 5색: 초록 '내 돈으로 맞아요'·파랑 '대출을 더하면 맞아요'(관심 탭 칸 '조건에 맞아요'는 초록 + 파랑), 예산 이름·대출 더해 보기
  { concept: '단지 조건 비교', terms: ['내 돈으로 맞아요', '대출을 더하면 맞아요', '조건에 맞아요', '확인이 필요해요', '조건 밖이에요', '판단할 자료가 없어요', '조건 맞음', '가격·교육 조건 맞음', '적합', '부적합', '추천 단지', '유망', '사세요'] },
  { concept: '예산·대출 더해 보기', terms: ['집 사는 데 쓸 수 있는 돈', '보유 자산(합계)', '대출 더해 보기', '대출 추정'] },
  // P47 역 가까움(직선거리, 도보 단정 없음)·조건 맞춤순(맞음 a/b — 순위 아님)
  { concept: '역 가까움·조건 맞춤순', terms: ['역 가까움', '직선거리', '역세권', '도보', '조건 맞춤순', '맞음', '판정 못함', '순위', '1위'] },
  // P48 가격 묶음(D128 — 가중치·점수 아님)·자동 레이어(D131). 시나리오 화면(지도 mock)에서는 지도 패널 글이 적게 세어진다(캡처 FOCUS_P48.md로 확인)
  { concept: '가격 묶음·자동 레이어', terms: ['가격이 맞아요', '가격 확인이 필요해요', '가격이 안 맞아요', '단지 선택으로 켬', '관련 레이어 켜기', '가중치', '점수'] },
  // P49 단지 카드 사실 비교(D136·D137)·계획 요약(D138)·사용자 AI에 넘기기(D139). 판단 말('좋은 단지'·'위험')은 쓰지 않음
  { concept: '좋은 점·아쉬운 점·계획대로 되면', terms: ['좋은 점', '아쉬운 점', '알아 둘 규칙', '계획대로 되면', '내 AI에게 물어보기', '좋은 단지', '위험'] },
  // P50 2D 단지 영역(D141~D148): 무늬 채우기·굵은 선·기호 배지, 원천(필지 경계·건물 윤곽), 대표점. 지도는 mock이라 시나리오 화면에서는 인스펙터 출처 줄만 세어진다(캡처 AREA_P50.md로 확인)
  { concept: '단지 영역', terms: ['단지 영역', '무늬', '기호 배지', '대표점', '필지 경계', '필지', '건물 윤곽', '연속지적도'] },
  // P51 공식 참고 WMS 그림(운영은 '준비 중'): 용도지역 그림·지적도 그림·지구단위계획구역
  { concept: '공식 참고 WMS', terms: ['용도지역', '지구단위계획구역', '지적도', '공식 참고', '색은 브이월드 지도 그대로예요', '지금 불러올 수 없어요'] },
  // P34 건물 나이: 사실(준공 n년·연한)만, '재건축 가능'·'재건축 확정'·'투자 가치'는 wording.ts가 막음
  { concept: '건물 나이', terms: ['사용승인일', '준공 연도', '준공', '재건축 연한', '리모델링 연한', '노후', '재건축 가능', '재건축 확정', '투자 가치'] },
  // P35 3D 건물: 높이 근거 문구(층수로 추정한 높이·높이 자료가 없어요)와 보기 이름. jsdom에는 WebGL이 없어 3D 화면 글은 대부분 세어지지 않는다(캡처 VIEW3D_P35.md로 확인)
  { concept: '3D 건물', terms: ['3D 건물', '층수로 추정한 높이', '높이 자료가 없어요', '북쪽이 위로', '입체', '3차원'] },
  // P36 미래 건물 자료(화면은 P37 — 지금은 0이 정상): 근거 수준 A 계획 범위·B 동 배치, 사업 단위 검토 전/끝, 자료 대기, 철거 후보. '완공 예정'·'확정'처럼 계획을 단정하는 말이 나오는지 함께 센다
  { concept: '미래 건물', terms: ['근거 수준', '계획 범위', '동 배치', '대표 모델', '자료 대기', '검토 전', '검토 끝', '철거 후보', '완공 예정', '확정 계획'] },
  // P37 보기 시점·철거 표시: 화면 이름은 '계획대로 지어지면'(버튼)·'계획 보기'(문서)·'철거 예정(확인된 것만)'(범례). 실제 자료는 그릴 사업 0건이라 시나리오 화면에서는 0이 정상
  { concept: '보기 시점', terms: ['계획대로 지어지면', '계획 보기', '철거 예정', '미래 모습', '자료 준비 중'] },
];

/** 한 텍스트에서 개념 묶음의 표현별 횟수(긴 표현부터 세고 지움) */
export function countTerms(text: string, terms: readonly string[]): Record<string, number> {
  let t = text;
  const out: Record<string, number> = {};
  for (const term of [...terms].sort((a, b) => b.length - a.length)) {
    const parts = t.split(term);
    out[term] = parts.length - 1;
    t = parts.join(' ');
  }
  return out;
}

// skip 까닭: 검사가 아니라 docs/review/TERMS.md를 쓰는 보고서 만들기라 평소 test·verify에서는 돌지 않는다(P20 C-2 "보고만").
// 다시 켜는 조건: `npm run review:terms`(scripts/review/terms.ts가 REVIEW_TERMS_WRITE=1로 이 파일만 돌림) — P62 0-1에서 확인.
describe.skipIf(process.env.REVIEW_TERMS_WRITE !== '1')('P20 C-2 용어 사용 현황', () => {
  it('docs/review/TERMS.md', async () => {
    const tally = new Map<string, { n: number; screens: Set<string> }>();
    for (const p of PRESETS)
      for (const id of FLOW_ORDER) {
        await renderReady(p.id, id);
        // 주 본문만(사이드바·고지는 화면마다 같은 글자라 뺌)
        const main = document.querySelector('main') ?? document.body;
        const text = (main.textContent ?? '').replace(/\s+/g, ' ');
        for (const g of TERM_GROUPS)
          for (const [term, n] of Object.entries(countTerms(text, g.terms))) {
            if (!n) continue;
            const k = `${g.concept}|${term}`;
            const cur = tally.get(k) ?? { n: 0, screens: new Set<string>() };
            cur.n += n;
            cur.screens.add(id);
            tally.set(k, cur);
          }
        cleanup();
      }
    const L: string[] = [
      '# 용어 사용 현황 (TERMS)',
      '',
      '`npm run review:terms`가 시나리오 4개 × S01~S17 본문(main)의 렌더 텍스트에서 센 값이다. **자동으로 바꾸지 않는다** — 영현님이 통일할 표현을 고른다.',
      '횟수는 화면을 렌더할 때마다 센 합계(같은 화면이 시나리오마다 다시 세어짐). 긴 표현을 먼저 세고 그 자리를 지워 짧은 표현과 겹치지 않게 했다(예: "전세 보증금"은 "보증금"으로 다시 세지 않음).',
      '',
      '## 개념별 표현',
      '',
      '| 개념 | 표현 | 횟수 | 나온 화면 |',
      '| --- | --- | ---: | --- |',
    ];
    const cands: string[] = [];
    for (const g of TERM_GROUPS) {
      const used = g.terms.filter((t) => tally.has(`${g.concept}|${t}`));
      for (const t of g.terms) {
        const v = tally.get(`${g.concept}|${t}`);
        L.push(`| ${g.concept} | ${t} | ${v?.n ?? 0} | ${v ? [...v.screens].sort().join(', ') : '-'} |`);
      }
      if (used.length > 1)
        cands.push(`| ${g.concept} | ${used.map((t) => `${t}(${tally.get(`${g.concept}|${t}`)!.n})`).join(' · ')} | ☐ ${used.join(' / ☐ ')} |`);
    }
    L.push('', '## 통일 후보 (같은 개념에 표현이 둘 이상)', '', '| 개념 | 쓰인 표현(횟수) | 고를 표현 |', '| --- | --- | --- |', ...cands, '');
    L.push('주의: "시세"(시세 입력·최대 시세)·"현금"(보유 현금)·"아파트"(매물 유형)처럼 같은 글자가 다른 뜻으로 쓰인 곳도 함께 세었다. 고를 때 화면 맥락을 같이 봐 주세요.', '');
    fs.writeFileSync(path.resolve(__dirname, '../docs/review/TERMS.md'), L.join('\n'), 'utf8');
    expect(tally.size).toBeGreaterThan(5);
  }, 900_000);
});
