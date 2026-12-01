/** A13-2a `/ops` "의견" 탭 — 운영자만(서버 GET /api/ops/feedback, 최근 200건, 사용자 id 없음). 본문은 서버가 이미 가린 값. */
import { useEffect, useState } from 'react';
import { callApi } from '../auth/serverApi';
import { FEEDBACK_KIND_LABEL, type FeedbackKind } from '../../shared/feedback';
import { FEEDBACK_COPY as C } from './feedbackCopy';

interface Row {
  id: string;
  route: string;
  kind: string;
  body: string;
  created_at: string;
}

export default function OpsFeedbackTab({ token }: { token: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    let alive = true;
    void callApi<{ feedback: Row[] }>('/api/ops/feedback', token).then((r) => alive && setRows(r.ok ? r.data.feedback : []));
    return () => {
      alive = false;
    };
  }, [token]);
  if (rows === null) return <p className="text-sm text-ink-sub">{C.opsLoading}</p>;
  if (rows.length === 0)
    return (
      <p className="text-sm text-ink-sub" data-testid="ops-feedback-empty">
        {C.opsEmpty}
      </p>
    );
  return (
    <ul className="space-y-2" data-testid="ops-feedback">
      {rows.map((r) => (
        <li key={r.id} className="space-y-1 rounded-card border border-border p-3 text-sm">
          <p className="text-xs text-ink-sub">
            {r.created_at.slice(0, 16).replace('T', ' ')} · {FEEDBACK_KIND_LABEL[r.kind as FeedbackKind] ?? r.kind} · <span data-role="name">{r.route}</span>
          </p>
          <p className="whitespace-pre-wrap break-words">{r.body}</p>
        </li>
      ))}
    </ul>
  );
}
