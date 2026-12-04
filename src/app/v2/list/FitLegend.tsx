/**
 * DS9 R1 지도 색 범례(접힌 채 시작 — `<details>`). 5색 이름(/pro 신호등 글 그대로) + 멀리 보기 스위치 두 개(기본 끔).
 * 스위치 값은 레이어와 같은 저장값(LayerState farRed·farGray — 상세 "지도에 같이 보기"와 같은 칸). 파랑 줄은 대출 더해 보기를 켰을 때만.
 * DS10 S5(D532): 맨 위 색 기준 전환 [조건 비교 | 건물 나이](처음 보임) · 준공 연차 보기 · 대출 더해 보기(대출을 넣은 사람만) 스위치를 접힌 안쪽에.
 * 지도 묶음(ListMap) 안에서만 쓰여 `/list` 첫 묶음에 들어가지 않는다. 규제 범례(ListV2 Legend, v2l-legend)와 다른 상자.
 */
import { useState } from 'react';
import { building3d } from '../../../config/colors';
import { plainList as L } from '../../../copy/plainList';
import type { ListupColor } from '../../../engine/listup/color';
import { AGE_COLORS, AGE_HEX, FIT_HEX, FIT_LABEL } from './fitMapModel';
import { FAR_SWITCH_IDS, MAP_BASEMAPS, type LayerId, type MapPrefs } from './listV2Model';

const ORDER: readonly ListupColor[] = ['green', 'blue', 'yellow', 'red', 'gray'];
const AGE_KEY = { 'age-young': 'young', 'age-remodel': 'remodel', 'age-rebuild': 'rebuild', 'age-unknown': 'unknown' } as const;

interface Props {
  far: Record<(typeof FAR_SWITCH_IDS)[number], boolean>;
  blueOn: boolean;
  onFar?: (id: LayerId) => void;
  prefs?: MapPrefs;
  onPrefs?: (p: Partial<MapPrefs>) => void;
  loanAvailable?: boolean;
  /** 나이 연한 규칙을 읽었는지(못 읽었으면 나이 4줄 대신 '준공 날짜 없음'만) */
  ageReady?: boolean;
  /** DS10 S7(D535) 2D·3D 전환(WebGL2가 없으면 넘기지 않음 → 단추 없음) */
  view?: { is3d: boolean; onView: (is3d: boolean) => void; onNorth: () => void };
  /** DS10 S8(D536) 보기 시점 [지금 | 미래 모습] */
  future?: { on: boolean; onFuture: (on: boolean) => void };
  /** DS10 S11(D540) 규제 레이어를 켰을 때 "빨간 테두리" 범례 줄(지도 위에 따로 보이던 것을 이 안으로) */
  reg?: boolean;
}

export default function FitLegend({ reg = false, far, blueOn, onFar, prefs, onPrefs, loanAvailable = false, ageReady = false, view, future }: Props) {
  const [open, setOpen] = useState(false);
  const mode = prefs?.color ?? 'fit';
  const sw = (id: string, checked: boolean, label: string, on: () => void) => (
    // 스위치 이름은 단추 이름과 같은 조작 이름(문장으로 세지 않음 — DS10 S7)
    <li key={id} data-copy="meta">
      <label>
        <input type="checkbox" role="switch" checked={checked} onChange={on} data-testid={`v2l-sw-${id}`} />
        {label}
      </label>
    </li>
  );
  return (
    <div className="v2l-fitlg" data-testid="v2l-fitlg-box">
      {view && (
        <div className="v2l-colormode v2l-view3d" role="radiogroup" aria-label={L.map3d.group} data-testid="v2l-view3d">
          {(['2d', '3d'] as const).map((v) => (
            <button key={v} type="button" role="radio" aria-checked={view.is3d === (v === '3d')} data-on={view.is3d === (v === '3d') ? '1' : undefined} onClick={() => view.onView(v === '3d')} data-testid={`v2l-view-${v}`}>
              {L.map3d.views[v]}
            </button>
          ))}
          {view.is3d && (
            <button type="button" className="v2l-view3d__north" onClick={view.onNorth} data-testid="v2l-north">
              {L.map3d.north}
            </button>
          )}
        </div>
      )}
      {future && (
        <div className="v2l-colormode" role="radiogroup" aria-label={L.map3d.futureGroup} data-testid="v2l-futureview">
          {(['now', 'future'] as const).map((v) => (
            <button key={v} type="button" role="radio" aria-checked={future.on === (v === 'future')} data-on={future.on === (v === 'future') ? '1' : undefined} onClick={() => future.onFuture(v === 'future')} data-testid={`v2l-futureview-${v}`}>
              {L.map3d.futureViews[v]}
            </button>
          ))}
        </div>
      )}
      {/* DS12-C C5(D603) 배경 지도 고르기는 레이어 패널에서 지도 단추 상자로 */}
      {prefs && onPrefs && (
        // 접힌 한 줄(색 기준과 같은 모양) — 펴면 네 가지(누름 칸 44px)
        <details className="v2l-basemapbox" data-testid="v2l-basemapbox">
          <summary className="v2l-fitlg__sum">{L.basemapTitle}</summary>
          <div className="v2l-basemaps" role="radiogroup" aria-label={L.basemapTitle} data-testid="v2l-basemaps">
            {MAP_BASEMAPS.map((b) => (
              <button key={b} type="button" role="radio" aria-checked={prefs.basemap === b} data-on={prefs.basemap === b ? '1' : undefined} onClick={() => onPrefs({ basemap: b })} data-testid={`v2l-basemap-${b}`}>
                {L.basemaps[b]}
              </button>
            ))}
          </div>
        </details>
      )}
      <details data-testid="v2l-fitlg" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
        <summary className="v2l-fitlg__sum" aria-label={L.legendLabel}>
          {L.legendTitle}
        </summary>
        {/* 접힌 동안 안쪽 글은 보이지 않으므로 글 검사에서도 뺀다(브라우저는 접힌 details 안 요소를 display:none으로 알려 주지 않음) */}
        <div data-copy-hidden={open ? undefined : ''}>
          {/* DS10 S11(D540) 색 기준 전환 [조건 비교 | 건물 나이]도 접힌 "색 기준" 안 맨 위(D532에서 처음 보이던 것을 옮김) */}
          {prefs && onPrefs && (
            <div className="v2l-colormode" role="radiogroup" aria-label={L.colorModeTitle} data-testid="v2l-colormode">
              {(['fit', 'age'] as const).map((m) => (
                <button key={m} type="button" role="radio" aria-checked={mode === m} data-on={mode === m ? '1' : undefined} onClick={() => onPrefs({ color: m })} data-testid={`v2l-colormode-${m}`}>
                  {L.colorModes[m]}
                </button>
              ))}
            </div>
          )}
          {mode === 'fit' ? (
            <ul className="v2l-fitlg__rows">
              {ORDER.filter((c) => c !== 'blue' || blueOn).map((c) => (
                <li key={c} data-color={c} data-copy="meta">
                  <i style={{ background: FIT_HEX[c] }} aria-hidden="true" />
                  {FIT_LABEL[c]}
                </li>
              ))}
            </ul>
          ) : (
            <ul className="v2l-fitlg__rows" data-testid="v2l-age-rows">
              {AGE_COLORS.filter((c) => ageReady || c === 'age-unknown').map((c) => (
                <li key={c} data-color={c} data-copy="meta">
                  <i style={{ background: AGE_HEX[c] }} aria-hidden="true" />
                  {L.ageLabels[AGE_KEY[c]]}
                </li>
              ))}
            </ul>
          )}
          {reg && (
            <p className="v2l-fitlg__reg" data-copy="meta" data-testid="v2l-legend">
              <i className="v2l-legend__reg" aria-hidden="true" />
              {L.legendReg}
            </p>
          )}
          <p className="v2l-fitlg__note" data-copy="meta">
            {mode === 'fit' ? L.legendFarNote : L.ageRuleNote}
          </p>
          <ul className="v2l-fitlg__sw">
            {mode === 'fit' && onFar && FAR_SWITCH_IDS.map((id) => (
              <li key={id} data-copy="meta">
                <label>
                  <input type="checkbox" role="switch" checked={far[id]} onChange={() => onFar(id)} data-testid={`v2l-far-${id}`} />
                  {L.layers[id]}
                </label>
              </li>
            ))}
            {prefs && onPrefs && sw('ageBadge', prefs.ageBadge, L.ageBadgeSwitch, () => onPrefs({ ageBadge: !prefs.ageBadge }))}
            {prefs && onPrefs && loanAvailable && sw('loan', prefs.loan, L.loanSwitch, () => onPrefs({ loan: !prefs.loan }))}
          </ul>
          {prefs && loanAvailable && (
            <p className="v2l-fitlg__note" data-copy="meta">
              {L.loanSwitchNote}
            </p>
          )}
          {view?.is3d && (
            <div className="v2l-fitlg__3d" data-testid="v2l-legend-3d">
              <h3 className="v2l-fitlg__sub" data-copy="box-title">
                {L.map3d.legendTitle}
              </h3>
              <ul className="v2l-fitlg__rows">
                {(['cx', 'ctx', 'flat'] as const).map((k) => (
                  <li key={k} data-copy="meta" data-row={k}>
                    <i className={`v2l-fitlg__bld v2l-fitlg__bld--${k}`} style={{ background: k === 'cx' ? `linear-gradient(90deg, ${FIT_HEX.green} 50%, ${FIT_HEX.yellow} 50%)` : building3d.base.fill }} aria-hidden="true" />
                    {L.map3d.rows[k]}
                  </li>
                ))}
              </ul>
              <p className="v2l-fitlg__note" data-copy="meta">
                {L.map3d.source}
              </p>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
