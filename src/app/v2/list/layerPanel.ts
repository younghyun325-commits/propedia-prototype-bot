/**
 * DS12-C C5(D603) 레이어 패널 — 늘 켜는 레이어와 묶음 넷.
 * listV2Model.ts는 MCP 묶음(api/_lib/mcpBundle.js)의 입력이라 그 파일을 건드리면 bundleVersion이 바뀐다 → 화면 전용 규칙은 이 파일에 둔다(MCP는 이 파일을 가져오지 않음).
 *  - 단지·단지 경계·개발 계획은 늘 켬: 패널·상세 "지도에 같이 보기"에서 빼고, 저장값(v19 그대로)에 끔이 남아 있어도 읽을 때 켬으로 본다.
 *  - 남은 레이어는 교통·교육·생활·규제·고시 네 묶음(묶음 제목 = 묶음 전체 켜기·끄기). 버튼 순서 = 이 표 순서.
 */
import type { IntakeFields } from '../../../domain/intakeStored';
import { DEFAULT_LAYERS as BASE_DEFAULT_LAYERS, layerDefaults as baseLayerDefaults, parseLayers as baseParseLayers, type LayerId, type LayerState } from './listV2Model';

export const ALWAYS_ON_LAYERS = ['complex', 'area', 'redev'] as const satisfies readonly LayerId[];

export type LayerGroupId = 'move' | 'edu' | 'life' | 'reg';
export const LAYER_GROUPS: readonly { id: LayerGroupId; layers: readonly LayerId[] }[] = [
  { id: 'move', layers: ['subway', 'bus'] },
  { id: 'edu', layers: ['school', 'schoolZone'] },
  { id: 'life', layers: ['mart', 'hospital', 'park', 'brokers'] },
  { id: 'reg', layers: ['reg', 'gosiParcel', 'zoning', 'district', 'cadastral'] },
];

export const isAlwaysOn = (id: LayerId): boolean => (ALWAYS_ON_LAYERS as readonly LayerId[]).includes(id);

export function withAlwaysOn(s: LayerState): LayerState {
  const out = { ...s };
  for (const id of ALWAYS_ON_LAYERS) out[id] = true;
  return out;
}

/** 화면이 쓰는 기본값(늘 켬 포함 — 개발 계획도 처음부터 켬) */
export const DEFAULT_LAYERS: LayerState = withAlwaysOn(BASE_DEFAULT_LAYERS);

export const layerDefaults = (fields: IntakeFields = {}): LayerState => withAlwaysOn(baseLayerDefaults(fields));

/** DS16: 화면에 그리는 레이어 아이콘 — 규제(🚫)는 깨져 보여 경고(⚠️)로. listV2Model.ts(MCP 묶음 입력)는 그대로 */
const ICON_FIX: Partial<Record<LayerId, string>> = { reg: '⚠️' };
export const layerIcon = (id: LayerId, icon: string): string => ICON_FIX[id] ?? icon;

export const parseLayers =(raw: string | null, defaults: LayerState = DEFAULT_LAYERS): LayerState => withAlwaysOn(baseParseLayers(raw, defaults));
