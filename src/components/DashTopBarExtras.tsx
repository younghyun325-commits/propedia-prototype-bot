/**
 * P38 C-3 대시보드 상단 바의 무거운 부분(지연 묶음): 규제 짧은 칩 + '내 조건 n' 버튼.
 * - 규제 칩: 짧은 이름만(합계 20자 예산, config/regulationLinks REGULATION_SHORT_NAME). 누르면 팝오버에 긴 문구(regulationText 'inspector')·출처·기준일,
 *   [지도에서 자세히 보기]는 지금 지도 인스펙터 규제 화면(P30)을 연다. 확인 전 표시는 팝오버 안(칩에는 읽기 프로그램용 글).
 * - 내 조건 n/m(P40 E-4): n = 채운 조건 수(기본값·빈 칸이 아닌 항목), m = 전체 항목 수(domain/conditionForm), 판정에 필요한 빈 칸이 있으면 작은 점.
 *   누르면 내 조건 패널(components/conditions/ConditionPanel, 주소 cp=1 push). P38의 칩 바 팝오버는 패널로 바꿨다(같은 항목을 두 곳에 두지 않음 —
 *   바뀐 기록·조건 넓혀 보기는 패널 아래 접힌 섹션). 빈 칸 팝업·패널·붙여넣기 안내는 이 묶음의 ConditionOverlays가 그린다(대시보드·설정 공용).
 * 팝오버는 role="dialog", Esc·바깥 누르기로 닫고 연 버튼으로 포커스를 돌려준다.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { regulationsLoader } from '../data/loadRegulations';
import { REGULATION_IDS, regulationById, type Regulation } from '../data/regulations';
import { REGULATION_CHIP_ORDER, REGULATION_SHORT_NAME, docIdForRegulation } from '../config/regulationLinks';
import { regulationText, todaySeoulIso } from '../lib/regulationText';
import { RegulationBadge } from './RegulationSummary';
import Term from './Term';
import { openRegulationInspector } from '../features/map/state/regulationNav';
import { useConditionProfile } from '../lib/conditionProfileStore';
import { panelCounts } from '../lib/conditionPanelModel';
import { openConditionPanel, useConditionUi } from '../lib/conditionUiStore';
import { TOPBAR_EMPTY_DOT_LABEL, topbarConditionsLabel } from '../lib/conditionCopy';
import ConditionOverlays from './conditions/ConditionOverlays';

/** 버튼 아래에 붙는 팝오버(role=dialog). Esc·바깥 누르기 → 닫고 버튼으로 포커스 */
function Popover({ anchor, label, onClose, testId, wide = false, children }: {
  anchor: HTMLElement;
  label: string;
  onClose: () => void;
  testId: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        anchor.focus();
      }
    };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor.contains(t)) return;
      // 팝오버 안에서 연 편집 창(body로 portal)은 바깥으로 보지 않는다
      if ((t as Element).closest?.('[role="dialog"]')) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [anchor, onClose]);
  const r = anchor.getBoundingClientRect();
  const vw = typeof window === 'undefined' ? 1280 : window.innerWidth;
  const width = Math.min(wide ? 760 : 360, vw - 16);
  const left = Math.max(8, Math.min(r.right - width, vw - width - 8));
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={label}
      tabIndex={-1}
      className="fixed z-50 max-h-[70vh] overflow-y-auto rounded-card border border-border bg-white p-3 text-sm shadow-lg focus:outline-none"
      style={{ top: r.bottom + 6, left, width }}
      data-testid={testId}
    >
      {children}
    </div>
  );
}

function RegulationPopoverBody({ reg, today }: { reg: Regulation; today: string }) {
  const t = regulationText(reg, 'inspector', today);
  return (
    <div className="space-y-2" data-regulation={reg.id}>
      <p className="font-semibold">
        <Term id={reg.glossaryId}>{t.title}</Term>
        <RegulationBadge text={t.badge} />
      </p>
      <p data-testid="regulation-popover-scope">{t.scope}</p>
      {t.scopeDetail && <p className="text-xs text-ink-muted">{t.scopeDetail}</p>}
      {t.period && <p className="text-xs text-ink-muted">{t.period}</p>}
      {t.statusText && <p className="text-xs font-semibold">{t.statusText}</p>}
      <div className="text-xs text-ink-muted" data-testid="regulation-popover-source">
        <p>출처 · 기준일 {reg.asOf}</p>
        <ul className="list-disc pl-4">
          {reg.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="underline">
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function TopRegulationChips() {
  const regs = regulationsLoader.useData();
  const [open, setOpen] = useState<{ id: string; el: HTMLElement } | null>(null);
  const today = todaySeoulIso();
  const list = regs.data
    ? REGULATION_CHIP_ORDER.filter((id) => REGULATION_IDS.includes(id))
        .map((id) => regulationById(regs.data, id))
        .filter((r): r is Regulation => r !== null)
    : [];
  const cur = open ? list.find((r) => r.id === open.id) : undefined;
  return (
    <nav aria-label="규제 지정" className="flex shrink-0 items-center gap-1" data-text-budget="top-regulation" data-testid="top-regulation-chips">
      {list.map((reg) => {
        const t = regulationText(reg, 'chip', today);
        return (
          <button
            key={reg.id}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open?.id === reg.id}
            onClick={(e) => setOpen(open?.id === reg.id ? null : { id: reg.id, el: e.currentTarget })}
            className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-border px-2.5 text-xs font-semibold text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand-indigo max-[899px]:h-11"
            data-testid="top-regulation-chip"
            data-regulation={reg.id}
            data-status={t.status}
            title={[t.title, t.scope].join(' · ')}
          >
            {REGULATION_SHORT_NAME[reg.id]}
            {(t.badge || t.statusText) && (
              <>
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-warn-text" />
                <span className="sr-only">({[t.badge, t.statusText].filter(Boolean).join(', ')})</span>
              </>
            )}
          </button>
        );
      })}
      {open && cur && (
        <Popover anchor={open.el} label={`${cur.name} 자세히`} onClose={() => setOpen(null)} testId="regulation-popover">
          <RegulationPopoverBody reg={cur} today={today} />
          <button
            type="button"
            className="mt-2 rounded-control border border-border px-2 py-1 text-xs hover:bg-surface"
            onClick={() => {
              openRegulationInspector(docIdForRegulation(cur.id));
              setOpen(null);
            }}
            data-testid="regulation-popover-map"
          >
            지도에서 자세히 보기
          </button>
        </Popover>
      )}
    </nav>
  );
}

export function MyConditionsButton() {
  const profile = useConditionProfile();
  const c = panelCounts(profile);
  const open = useConditionUi((s) => !!s.panel);
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={(e) => openConditionPanel(null, null, e.currentTarget)}
      className="relative inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-control border border-primary-border px-2.5 text-xs font-semibold text-primary-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand-indigo max-[899px]:h-11"
      data-testid="my-conditions"
      data-count={c.filled}
      data-total={c.total}
    >
      {topbarConditionsLabel(c.filled, c.total)}
      {c.emptyNeeded > 0 && (
        <span className="h-1.5 w-1.5 rounded-full bg-warn-dot" role="img" aria-label={TOPBAR_EMPTY_DOT_LABEL} data-testid="my-conditions-dot" />
      )}
    </button>
  );
}

export default function DashTopBarExtras() {
  return (
    <>
      <TopRegulationChips />
      <MyConditionsButton />
      <ConditionOverlays />
    </>
  );
}
