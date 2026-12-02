/**
 * DS2-2 copy:plain·copy:budget이 그려서 보는 새 디자인 화면 목록. 화면의 ui.v2를 켤 때(DS3~) 그 화면을 여기에 더한다
 * (tests/copy가 FEATURES.uiV2가 true인 주소마다 항목이 있는지 확인). render는 폭(모바일 402·데스크톱 1440)마다 그 폭의 화면을 그린다(DS3 — D401).
 * 상태가 여럿인 화면(질문 일곱 개·가져오기 결과 등)은 대표 상태마다 한 항목.
 */
import type { ReactElement } from 'react';
import type { Viewport } from './check';
import { CopyPassSample } from './CopySamples';
import { HomeV2View } from '../app/v2/HomeV2';

export interface V2Screen {
  id: string;
  /** FEATURES.uiV2의 주소 키(또는 /dev/ui) */
  route: string;
  render: (vp: Viewport) => ReactElement;
}

export const V2_SCREENS: readonly V2Screen[] = [
  { id: 'dev-ui-sample', route: '/dev/ui', render: () => <CopyPassSample /> },
  { id: 'home', route: '/', render: (vp) => <div data-ui="v2"><HomeV2View viewport={vp} /></div> },
];
