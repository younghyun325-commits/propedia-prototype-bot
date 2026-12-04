/**
 * DS12-C C5(D603) 레이어 패널 문구 — 묶음 이름 넷 · 법정 이름(용도지역·지구단위계획구역).
 * plainList.ts는 MCP 묶음의 입력이라(그 파일을 고치면 bundleVersion이 바뀜) 화면 전용으로 바뀐 이름은 이 파일에서 덮어쓴다.
 */
import { plainList as L } from './plainList';
import type { LayerGroupId } from '../app/v2/list/layerPanel';

type LayerNameId = keyof typeof L.layers;

export const plainLayers = {
  /** 레이어 이름(용도지역·지구단위계획구역은 법정 이름) */
  names: { ...L.layers, zoning: '용도지역', district: '지구단위계획구역' } as Record<LayerNameId, string>,
  /** 묶음 넷(단지·단지 경계·개발 계획은 늘 켜짐이라 패널 밖) */
  groups: { move: '교통', edu: '교육', life: '생활', reg: '규제·고시' } as Record<LayerGroupId, string>,
  /** 묶음 아래 11px 한 줄 */
  groupNote: { reg: '빨간 테두리는 살 때 허가가 필요한 곳이에요' } as Partial<Record<LayerGroupId, string>>,
  /** 묶음 제목 단추(묶음 전체 켜기·끄기) 읽기 이름 */
  groupAll: (name: string, on: boolean) => `${name} ${on ? '모두 끄기' : '모두 켜기'}`,
  zoningIndex: '용도지역 색 보기',
};
