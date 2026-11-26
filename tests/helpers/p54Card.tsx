/**
 * P54 단지 카드 "나에게 중요한 것" 화면 테스트 공용(은마 가짜 판정 결과 — P49 테스트와 같은 모양).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DashAppCard } from '../../src/pages/analyze/S13MapPage';
import type { FitItem, FitResult } from '../../src/engine/fit';
import type { AppPoint } from '../../src/features/map/state/appLayer';

export const EUNMA_POINT: AppPoint = { complexId: 'kapt:A13583507', assetType: 'apartment', name: '은마', bjd: '1168010600', lon: 127.0635, lat: 37.4995, coord: 'origin', originId: null, status: 'red', pnu: null };
const item = (key: FitItem['key'], verdict: FitItem['verdict'], fact: string, extra: Partial<FitItem> = {}): FitItem => ({ key, verdict, severity: 'none', fact, ...extra });
export const fitOf = (status: FitResult['status'], items: FitItem[]): FitResult => ({ status, band: '30', items, priceBasis: 'maxPrice', priceLimitMan: 120000, perBand: [], loan: null, loanNote: null });
export const EUNMA_FIT = fitOf('red', [
  item('price', 'fail', '추정 범위 아래쪽 31억 9,100만도 내 돈 12억 + 대출 추정 4억 = 16억보다 높아요'),
  item('band', 'pass', '이 단지에 30평대 거래 기록이 있어요'),
  item('regulation', 'pass', '직접 살 집으로 산다면, 사기 전에 구청 허가를 받아야 해요(확인 전)'),
  item('grade', 'pass', '추정 A등급'),
]);
export const GREEN_FIT = fitOf('green', [
  item('price', 'pass', '추정 범위 10억~11억이 내 가격 기준 12억 안이에요'),
  item('band', 'pass', '이 단지에 30평대 거래 기록이 있어요'),
  item('regulation', 'pass', '직접 살 집으로 산다면, 사기 전에 구청 허가를 받아야 해요(확인 전)'),
]);

export const renderCard = (f: FitResult = EUNMA_FIT, p: AppPoint = EUNMA_POINT) =>
  render(
    <MemoryRouter>
      <div data-text-budget="inspector-complex">
        <DashAppCard p={p} row={undefined} gosi={null} mode="live" band="30" edu={undefined} eduFile={null} fit={f} fitTrace={null} households={4424} dongName="대치동" estimateAsOf="2026-10" />
      </div>
    </MemoryRouter>,
  );

export const openPurpose = () => fireEvent.click(screen.getByTestId('dash-sec-purpose-head'));
/** 목적 자료(persona-rules.json)를 받은 뒤까지 기다림 */
export const rulesReady = async () => (await screen.findAllByTestId('purpose-rule')).length;
export const ruleIds = (root: ParentNode = document) => [...root.querySelectorAll('[data-testid="purpose-rule"]')].map((e) => e.getAttribute('data-id'));
