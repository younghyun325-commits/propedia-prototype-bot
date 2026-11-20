import { formatDate } from '../data/format';

interface Props {
  title: string | null;
  url?: string | null;
  /** YYYY-MM-DD */
  checkedOn: string;
}

/** "10·15 대책 · 확인 2026.11.12" 같은 출처 칩. 출처가 없으면 "원문 확인 필요". */
export default function SourceChip({ title, url, checkedOn }: Props) {
  const text = `${title ?? '출처 원문 확인 필요'} · 확인 ${formatDate(checkedOn)}`;
  const cls =
    'inline-flex max-w-full items-center rounded border border-border bg-surface px-2 py-0.5 text-xs text-ink-sub';
  if (url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={`${cls} hover:border-primary-border hover:text-primary-ink`}
        title={url}
      >
        <span className="truncate" data-proper-noun="source-title">
          {text}
        </span>
      </a>
    );
  }
  return (
    <span className={`${cls} ${title ? '' : 'text-warn-text'}`}>
      {/* P29 E-3 출처 제목(고유명사, PROPER_NOUN_FIELDS)이라 쉬운 설명을 달지 않는다(config/termExceptions.ts) */}
      <span className="truncate" data-proper-noun="source-title">
        {text}
      </span>
    </span>
  );
}
