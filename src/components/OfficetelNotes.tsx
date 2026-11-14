import { gangnamLoaders } from '../data/loadGangnam';
import { officetelNotes } from '../lib/officetelNotes';

/** P10 B-7 오피스텔 고지(S12·S06·S11이 같은 문구 묶음을 쓴다) */
export default function OfficetelNotes({
  testId = 'officetel-notes',
  extra = [],
}: {
  testId?: string;
  extra?: readonly string[];
}) {
  const est = gangnamLoaders.officetelEstimates.useData();
  const lines = [...officetelNotes(est.data ?? null), ...extra];
  return (
    <ul
      className="list-disc space-y-1 rounded-card border border-border bg-white py-3 pl-9 pr-5 text-sm text-ink-sub"
      data-testid={testId}
    >
      {lines.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}
