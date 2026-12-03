/**
 * A02-2 `/import` 내 AI 기억 가져오기. ① 질문(data-src/import-prompt.md) 복사 ② AI 답 붙여넣기 → 기기 안에서 읽기(domain/aiAnswer parseAiAnswer —
 * ```propedia-profile 블록·조건 링크·옛 ```propedia 묶음, LLM·네트워크 없음) ③ 읽은 값 확인([맞아요]·[고칠게요]·[모두 맞아요]).
 * "다른 방법"에는 기존 조건 링크·6자리 연결 코드 길(`/pro`의 '내 AI로 채우기' 시트, 기존 함수 그대로)을 모았다. 그 길로 들어온 같은 칸 값도 아래 확인 목록에 보인다.
 * 붙여 넣은 글은 저장하지 않는다(화면 상태만).
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import promptText from '../../../data-src/import-prompt.md?raw';
import { parseAiAnswer, AI_ANSWER_FAIL_TEXT } from '../../domain/aiAnswer';
import { PROFILE_BLOCK_TEXT } from '../../domain/intakeImport';
import { confirmIntake, importIntoProfile, useIntakeView } from '../../lib/intakeStore';
import type { IntakeField, IntakeKey } from '../../domain/intakeProfile';
import { FIELD_LABEL, IMPORT_COPY as C, MONEY_NOTE, isMoneyKey, valueText } from './intakeCopy';
import { APP_PATHS, PAGE_TITLES } from '../copy';
import { settingsPath } from '../../config/home';

/** 사람이 쓰는 말 그대로(확인 목록의 칸 순서) */
const LIST_ORDER: IntakeKey[] = ['use', 'cash_band', 'loan', 'income_band', 'homes', 'sell_band', 'commute', 'household', 'move_in_by', 'property_types', 'area_m2', 'must'];

export default function ImportPage() {
  const { fields } = useIntakeView();
  const [text, setText] = useState('');
  const [notes, setNotes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copy, setCopy] = useState<'idle' | 'ok' | 'fail'>('idle');

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopy('ok');
    } catch {
      setCopy('fail');
    }
  };

  const read = () => {
    const r = parseAiAnswer(text);
    if (!r.ok) {
      setError(AI_ANSWER_FAIL_TEXT[r.reason]);
      setNotes([]);
      return;
    }
    setError(null);
    const keys = importIntoProfile(r);
    const n: string[] = [keys.length ? C.readCount(keys.length) : C.noValues];
    if (r.from === 'profile') {
      if (r.profile.multiple) n.push(PROFILE_BLOCK_TEXT.multiple);
      if (r.profile.unknownKeys.length) n.push(PROFILE_BLOCK_TEXT.unknown(r.profile.unknownKeys.length));
      if (r.profile.unreadable.length) n.push(PROFILE_BLOCK_TEXT.unreadable(r.profile.unreadable.length));
    }
    setNotes(n);
    // 붙여 넣은 글은 읽은 뒤 비운다(저장하지 않음)
    setText('');
  };

  // AI 기억·내가 말함(AI를 거쳐 온 값)만 확인 목록에
  const list = LIST_ORDER.filter((k) => {
    const f = fields[k];
    return f && (f.source === 'llm' || f.source === 'said');
  }).map((k) => [k, fields[k]!] as [IntakeKey, IntakeField]);
  const pending = list.filter(([, f]) => !f.confirmed).map(([k]) => k);

  return (
    <section className="space-y-6" data-testid="import-page">
      <div className="space-y-1">
        <h1 className="text-xl font-bold" data-testid="page-title">
          {PAGE_TITLES.import}
        </h1>
        <p className="text-sm text-ink-sub">{C.lead}</p>
      </div>

      <div className="space-y-2">
        <h2 className="text-base font-semibold">{C.step1}</h2>
        <p className="text-sm text-ink-sub">{C.anyAi}</p>
        <button type="button" onClick={copyPrompt} className="min-h-11 rounded-control bg-primary px-4 text-sm font-semibold text-white" data-testid="import-copy">
          {copy === 'ok' ? C.copied : C.copy}
        </button>
        {copy === 'fail' && (
          <>
            <p className="text-xs text-ink-sub" role="status">
              {C.copyFailed}
            </p>
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-control border border-border bg-surface p-3 text-xs" data-testid="import-prompt-text">
              {promptText}
            </pre>
          </>
        )}
      </div>

      <div className="space-y-2">
        <h2 className="text-base font-semibold">
          <label htmlFor="import-paste">{C.step2}</label>
        </h2>
        <textarea
          id="import-paste"
          aria-label={C.pasteLabel}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          className="w-full min-w-0 rounded-control border border-border p-3 text-sm"
          data-testid="import-paste"
        />
        <p className="text-xs text-ink-muted">{C.local}</p>
        <p className="text-xs text-ink-muted" data-testid="money-note">
          {MONEY_NOTE}
        </p>
        <button type="button" onClick={read} disabled={!text.trim()} className="min-h-11 rounded-control border border-primary-border px-4 text-sm font-semibold text-primary-ink disabled:opacity-40" data-testid="import-read">
          {C.read}
        </button>
        {error && (
          <p className="text-sm text-warn" role="alert" data-testid="import-error">
            {error}
          </p>
        )}
        {notes.length > 0 && (
          <ul className="space-y-1 text-sm text-ink-sub" role="status" data-testid="import-notes">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
      </div>

      {list.length > 0 && (
        <div className="space-y-3" data-testid="import-list">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex-1 text-base font-semibold">{C.step3}</h2>
            {pending.length > 0 && (
              <button type="button" onClick={() => confirmIntake(pending)} className="min-h-11 rounded-control bg-primary px-4 text-sm font-semibold text-white" data-testid="import-all-ok">
                {C.allOk}
              </button>
            )}
          </div>
          <ul className="divide-y divide-border rounded-card border border-border">
            {list.map(([k, f]) => (
              <li key={k} className="space-y-2 p-3" data-testid={`import-row-${k}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-ink-sub">{FIELD_LABEL[k]}</span>
                  <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs text-primary-ink" data-testid={`import-badge-${k}`}>
                    {C.aiBadge}
                  </span>
                </div>
                <p className="break-words text-base font-semibold" data-role="name">
                  {valueText(k, f.value)}
                </p>
                {isMoneyKey(k) && <p className="text-xs text-ink-muted">{MONEY_NOTE}</p>}
                {f.needsCheck && <p className="text-xs text-warn">{C.needsCheck}</p>}
                {f.confirmed ? (
                  <p className="text-sm text-primary-ink" data-testid={`import-done-${k}`}>
                    {C.confirmed}
                  </p>
                ) : (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => confirmIntake([k])} className="min-h-11 flex-1 rounded-control border border-primary-border px-3 text-sm text-primary-ink" data-testid={`import-ok-${k}`}>
                      {C.ok}
                    </button>
                    <Link to={`${APP_PATHS.profile}?edit=${k}`} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-control border border-border px-3 text-sm text-ink-sub" data-testid={`import-fix-${k}`}>
                      {C.fix}
                    </Link>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <Link to={APP_PATHS.profile} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-ink" data-testid="import-go-profile">
            {C.goProfile}
          </Link>
        </div>
      )}

      <details className="rounded-card border border-border p-3" data-testid="import-other-ways">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{C.otherWays}</summary>
        <p className="mt-2 text-sm text-ink-sub">{C.otherWaysLead}</p>
        <Link to={settingsPath('ai')} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-primary-ink" data-testid="import-other-pro">
          {C.otherWaysOpen}
        </Link>
      </details>
    </section>
  );
}
