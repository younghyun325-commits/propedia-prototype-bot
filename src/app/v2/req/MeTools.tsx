/**
 * DS10 S12-4(D568) 내 결과 `/me` 맨 아래 접힌 묶음 — 설정(글자 크기, 옛 /pro 설정 '보기') · 어려운 말 풀이(옛 /glossary, 열 때 받음) ·
 * 내 확인 요청 목록 파일(옛 S17 통화 기록 CSV — 요청 번호·상태·날짜·단지 수만, 돈 값·전화번호·이름 없음, Blob + UTF-8 BOM, 네트워크 없음).
 * 로그인하지 않아도 설정·말 풀이는 보인다.
 */
import { lazy, Suspense, useState } from 'react';
import { plainTools as T } from '../../../copy/plainTools';
import { FONT_SCALES, useUiPrefs } from '../../../store/uiPrefs';
import Button from '../../../ui/Button';
import Segmented from '../../../ui/Segmented';
import { dayText, statusText } from './reqModel';
import type { MeRequestCard } from './MeV2';

const GlossaryList = lazy(() => import('./GlossaryList'));

/** CSV 한 칸 — 쉼표·따옴표·줄바꿈이 있으면 따옴표로 감쌈 */
const cell = (v: string | number): string => {
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** 내 확인 요청 → CSV 글(BOM 포함). 돈 값·연락처는 들어갈 칸이 없다 */
export function requestsCsv(rows: readonly MeRequestCard[]): string {
  const lines = [T.csv.headerLine, ...rows.map((r) => [r.id, statusText(r.status), dayText(r.created_at), r.count].map(cell).join(','))];
  return `${String.fromCharCode(0xfeff)}${lines.join('\r\n')}\r\n`;
}

function downloadCsv(rows: readonly MeRequestCard[]): void {
  const blob = new Blob([requestsCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = T.csv.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export default function MeTools({ rows }: { rows: readonly MeRequestCard[] | null }) {
  const scale = useUiPrefs((s) => s.fontScale);
  const setScale = useUiPrefs((s) => s.setFontScale);
  const [glossOpen, setGlossOpen] = useState(false);
  return (
    // S11 처음 보이는 글 절반 이하(보충 3 #7): 모두 접힌 한 줄 "설정" 안(목록 파일·글자 크기·말 풀이)
    <div className="v2m-tools" data-testid="v2m-tools">
      <details className="v2m-more" data-testid="v2m-settings">
        <summary className="v2r-h2" data-copy="card-line">
          {T.settings.title}
        </summary>
        {rows && rows.length > 0 && (
          <Button variant="glass" size="sm" onClick={() => downloadCsv(rows)} data-testid="v2m-csv">
            {T.csv.button}
          </Button>
        )}
        <div className="v2m-setting" data-testid="v2m-font">
          <span data-copy="card-line">{T.settings.font}</span>
          <Segmented
            label={T.settings.font}
            value={String(scale)}
            onChange={(v) => setScale(Number(v) as (typeof FONT_SCALES)[number]['value'])}
            options={FONT_SCALES.map((f) => ({ value: String(f.value), label: f.label }))}
          />
        </div>
      <details className="v2m-more" data-testid="v2m-glossary" onToggle={(e) => setGlossOpen((e.currentTarget as HTMLDetailsElement).open)}>
        <summary className="v2r-h2" data-copy="card-line">
          {T.glossary.title}
        </summary>
        {glossOpen && (
          <Suspense fallback={<p data-copy="card-line">{T.glossary.loading}</p>}>
            <GlossaryList />
          </Suspense>
        )}
      </details>
      </details>
    </div>
  );
}
