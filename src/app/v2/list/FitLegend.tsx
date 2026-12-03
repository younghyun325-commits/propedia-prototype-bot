/**
 * DS9 R1 지도 색 범례(접힌 채 시작 — `<details>`). 5색 이름(/pro 신호등 글 그대로) + 멀리 보기 스위치 두 개(기본 끔).
 * 스위치 값은 레이어와 같은 저장값(LayerState farRed·farGray — 상세 "지도에 같이 보기"와 같은 칸). 파랑 줄은 대출 더해 보기를 켰을 때만.
 * 지도 묶음(ListMap) 안에서만 쓰여 `/list` 첫 묶음에 들어가지 않는다. 규제 범례(ListV2 Legend, v2l-legend)와 다른 상자.
 */
import { useState } from 'react';
import { plainList as L } from '../../../copy/plainList';
import type { ListupColor } from '../../../engine/listup/color';
import { FIT_HEX, FIT_LABEL } from './fitMapModel';
import { FAR_SWITCH_IDS, type LayerId } from './listV2Model';

const ORDER: readonly ListupColor[] = ['green', 'blue', 'yellow', 'red', 'gray'];

export default function FitLegend({ far, blueOn, onFar }: { far: Record<(typeof FAR_SWITCH_IDS)[number], boolean>; blueOn: boolean; onFar?: (id: LayerId) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="v2l-fitlg" data-testid="v2l-fitlg" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="v2l-fitlg__sum" aria-label={L.legendLabel}>
        {L.legendTitle}
      </summary>
      {/* 접힌 동안 안쪽 글은 보이지 않으므로 글 검사에서도 뺀다(브라우저는 접힌 details 안 요소를 display:none으로 알려 주지 않음) */}
      <div data-copy-hidden={open ? undefined : ''}>
        <ul className="v2l-fitlg__rows">
          {ORDER.filter((c) => c !== 'blue' || blueOn).map((c) => (
            <li key={c} data-color={c}>
              <i style={{ background: FIT_HEX[c] }} aria-hidden="true" />
              {FIT_LABEL[c]}
            </li>
          ))}
        </ul>
        <p className="v2l-fitlg__note" data-copy="meta">
          {L.legendFarNote}
        </p>
        {onFar && (
          <ul className="v2l-fitlg__sw">
            {FAR_SWITCH_IDS.map((id) => (
              <li key={id}>
                <label>
                  <input type="checkbox" role="switch" checked={far[id]} onChange={() => onFar(id)} data-testid={`v2l-far-${id}`} />
                  {L.layers[id]}
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
