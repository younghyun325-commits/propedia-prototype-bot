/** A01 E-5 `/` 시작 화면: 세 갈래(내 AI 기억 · 질문 7개 · 직접 입력·지도). 첫 화면 묶음에 들어간다(가볍게) */
import { Link } from 'react-router-dom';
import { START_COPY } from '../copy';

export default function StartChoicePage() {
  return (
    <section className="space-y-4" data-testid="start-choice">
      <div className="space-y-1">
        <h1 className="text-xl font-bold" data-testid="page-title">
          {START_COPY.title}
        </h1>
        <p className="text-sm text-ink-sub">{START_COPY.lead}</p>
      </div>
      <ul className="space-y-3">
        {START_COPY.ways.map((w) => (
          <li key={w.to}>
            <Link
              to={w.to}
              className="block min-h-11 rounded-card border border-border bg-white p-4 hover:border-primary-border focus-visible:border-primary-border"
              data-testid={w.testId}
            >
              <span className="block text-base font-semibold text-ink">{w.title}</span>
              <span className="mt-1 block text-sm text-ink-sub">{w.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
