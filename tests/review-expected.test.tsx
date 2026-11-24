/**
 * P19 G-2 검토 기대값 — 시나리오 1 "기준(조건 안 단지 + 조건 밖 은마)"로 화면을 실제로 렌더해 핵심 숫자를 뽑는다(현재 앱이 내는 값, 정답이 아님).
 * - 쓰기: `npm run review:expected`(scripts/review/expected.ts가 REVIEW_EXPECTED_WRITE=1로 이 파일을 돌림) →
 *   docs/review/expected.json + REVIEW_CHECKLIST.md의 `<!-- expected:start -->`~`<!-- expected:end -->` 표.
 * - 평소(npm test): 지금 앱 값이 expected.json과 같은지 검사하고, 다르면 "npm run review:expected로 갱신하세요"로 실패한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { installFetch, smokeScreen } from './helpers/smokeHarness';
import { useAppLayer } from '../src/features/map/state/appLayer';
import type { ScreenId } from '../src/screens';
import {
  EXPECTED_JSON,
  REVIEW_CHECKLIST,
  expectedTableMarkdown,
  replaceExpectedBlock,
  type ExpectedFile,
  type ExpectedRow,
} from './helpers/reviewExpected';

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

const M = String.raw`[\d][\d억천만,\s]*원`;
/** 화면별로 뽑을 숫자(정규식의 1번째 묶음, 여러 묶음이면 " · "로 잇는다) */
const PICKS: { screen: ScreenId; key: string; label: string; re: RegExp }[] = [
  { screen: 'S03', key: 'dsr_room', label: 'DSR 여유(연)', re: new RegExp(`DSR 여유 연 (${M})`) },
  { screen: 'S06', key: 'ltv_limit', label: 'LTV 한도(요약 패널)', re: new RegExp(`LTV 한도(${M})`) },
  { screen: 'S09', key: 'raisable', label: '마련 가능 금액', re: new RegExp(`(${M}) 마련 가능`) },
  { screen: 'S09', key: 'max_price', label: '최대 시세(고른 대출 포함)', re: new RegExp(`살 수 있는 최대 시세(?!를)[^\\d]*?(${M})`) },
  { screen: 'S09', key: 'max_price_mortgage_only', label: '최대 시세(주담대만)', re: new RegExp(`주담대만 이용하면 (${M})`) },
  { screen: 'S09', key: 'mix_price', label: '도우미 검토 가격', re: new RegExp(`지금 (${M}) 기준`) },
  { screen: 'S09', key: 'mix_rows', label: '도우미 행 수·대출 범위', re: new RegExp(`대출 합계 0원부터 (${M})까지 (\\d+)개 행`) },
  { screen: 'S10', key: 'after_tax', label: '세후 예금 금리', re: /세후 연 ([\d.]+%)/ },
  { screen: 'S10', key: 'equity_loan', label: '기준 가격의 자기자본·대출', re: new RegExp(`처음 입력한 시세자기자본 (${M}) \\+ 대출 (${M})`) },
  { screen: 'S11', key: 'g', label: '필요 연 상승률(예금 기준)', re: /집값이 연 ([\d.]+%) 오르면/ },
  { screen: 'S11', key: 'breakeven', label: '손익분기 매도가', re: new RegExp(`손익분기 매도가(${M})`) },
  { screen: 'S12', key: 'max_purchase', label: 'S12 최대 매입가', re: new RegExp(`최대 매입가 (${M})`) },
  { screen: 'S12', key: 'dongs', label: '가격·교육 조건 맞는 단지가 있는 동', re: /\((?:순위나 점수가 아니에요\. )?(\d+\/14)개 동\)/ },
  { screen: 'S12', key: 'first_row', label: '정렬 첫 행(중심·하한 기준 단지×평형대)', re: /계획·사업 고시([가-힣]+동)(?:[✓!✕?](?:초록|노랑|빨강|회색) \d+곳)*(\d+) \(하한 기준 (\d+)\)/ },
  { screen: 'S13', key: 'dong_matches', label: '자곡동 가격·교육 조건 맞음(추정 중심) 단지×평형대', re: /교육 조건 맞음\(추정 중심\) 단지×평형대(\d+곳)/ },
  // P46 D113 5색(파랑 추가)
  { screen: 'S13', key: 'dong_fit', label: '자곡동 단지 조건 비교(초록·파랑·노랑·빨강·회색)', re: /이 동 단지 조건 비교(✓초록 \d+곳₩파랑 \d+곳!노랑 \d+곳✕빨강 \d+곳\?회색 \d+곳)/ },
  { screen: 'S13', key: 'dong_median', label: '자곡동 추정 시세 중앙값(단지 수)', re: new RegExp(`추정 시세 중앙값(${M} \\(\\d+곳\\))`) },
  { screen: 'S14', key: 'feasible_range', label: '강남자곡힐스테이트아파트 30평대 추정 범위(S14 첫 카드)', re: /추정 범위([^(]+?) \(중심/ },
  { screen: 'S15', key: 'feasible_brokers', label: '강남자곡힐스테이트아파트 근처 중개사무소(단지 안 · 같은 동)', re: /단지 안 (\d+) · 같은 동 (\d+)/ },
  { screen: 'S16', key: 'ref_range', label: '강남자곡힐스테이트아파트 추정 범위·신뢰도(S16 참고 정보)', re: /추정 범위 ([^·]+?) · 신뢰도 ([ABC])/ },
  { screen: 'S16', key: 'academies', label: '강남자곡힐스테이트아파트 1km 학원·교습소', re: /학원 1km ([\d,]+곳)/ },
  { screen: 'S17', key: 'asking_position', label: '호가 34억 5천만 원의 위치(S17)', re: /호가 [\d억천만,\s]+원· (추정 범위\([^)]+\) ?[가-힣 %\d.]*?)(?=검토용|아직|$)/ },
];

async function collect(): Promise<ExpectedRow[]> {
  const screens = [...new Set(PICKS.map((p) => p.screen))];
  const texts = new Map<ScreenId, string>();
  for (const id of screens) texts.set(id, (await smokeScreen('baseline', id)).text);
  return PICKS.map((p) => {
    const m = p.re.exec(texts.get(p.screen) ?? '');
    const value = m ? m.slice(1).map((x) => x.trim()).join(' · ') : '(못 찾음)';
    return { screen: p.screen, key: p.key, label: p.label, value };
  });
}

describe('P19 G-2 검토 기대값(시나리오 1, 현재 앱 값)', () => {
  it('화면 값이 docs/review/expected.json과 같다', async () => {
    const rows = await collect();
    expect(rows.filter((r) => r.value === '(못 찾음)').map((r) => `${r.screen} ${r.key}`)).toEqual([]);
    if (process.env.REVIEW_EXPECTED_WRITE === '1') {
      const file: ExpectedFile = {
        scenario: 'baseline',
        scenario_name: '기준(조건 안 단지 + 조건 밖 은마)',
        note: '현재 앱이 내는 값이며 정답이 아니다. npm run review:expected가 화면을 렌더해 뽑는다.',
        rows,
      };
      fs.mkdirSync(path.dirname(EXPECTED_JSON), { recursive: true });
      fs.writeFileSync(EXPECTED_JSON, `${JSON.stringify(file, null, 2)}\n`, 'utf8');
      const md = fs.readFileSync(REVIEW_CHECKLIST, 'utf8');
      fs.writeFileSync(REVIEW_CHECKLIST, replaceExpectedBlock(md, expectedTableMarkdown(file)), 'utf8');
      return;
    }
    const saved = JSON.parse(fs.readFileSync(EXPECTED_JSON, 'utf8')) as ExpectedFile;
    const diff = rows
      .map((r) => ({ r, s: saved.rows.find((x) => x.screen === r.screen && x.key === r.key) }))
      .filter(({ r, s }) => !s || s.value !== r.value)
      .map(({ r, s }) => `${r.screen} ${r.label}: 저장 ${s?.value ?? '(없음)'} → 지금 ${r.value}`);
    expect(diff, `앱 값이 바뀌었어요. npm run review:expected로 docs/review/expected.json과 REVIEW_CHECKLIST.md 표를 갱신하세요.\n${diff.join('\n')}`).toEqual([]);
  }, 120_000);
});
