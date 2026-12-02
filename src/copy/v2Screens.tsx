/**
 * DS2-2 copy:plain·copy:budget이 그려서 보는 새 디자인 화면 목록. 화면의 ui.v2를 켤 때(DS3~) 그 화면을 여기에 더한다
 * (tests/copy가 FEATURES.uiV2가 true인 주소마다 항목이 있는지 확인). 지금은 켜진 화면이 없어 /dev/ui 예시 하나.
 */
import type { ReactElement } from 'react';
import { CopyPassSample } from './CopySamples';

export interface V2Screen {
  id: string;
  /** FEATURES.uiV2의 주소 키(또는 /dev/ui) */
  route: string;
  render: () => ReactElement;
}

export const V2_SCREENS: readonly V2Screen[] = [{ id: 'dev-ui-sample', route: '/dev/ui', render: () => <CopyPassSample /> }];
