/**
 * P57 5-1 출처 카드(link_only 공통 — 조감도·평면도): 기관 이름 · 제목 · 날짜(없으면 "날짜 미상") · [원문에서 보기 ↗](새 탭, noopener noreferrer)
 * · 회색 한 줄 "이미지는 원문에서 보세요. 권리 때문에 여기에 싣지 않아요." · confirmed false면 '확인 전' 배지.
 * 조감도 카드에는 "용역사가 그린 초안이라 실제와 다를 수 있어요"를 붙인다(draft). 이미지를 불러오지 않는다(link_only).
 * kogl_1·permission 이미지(image 경로)는 원본 그대로 보이는 자리만 둔다(P45 근거 창과 같은 방식 — 이번 실제 기록 0건).
 */
import { MEDIA_COPY as C, type MediaSource } from '../../domain/media';

export default function SourceCard({
  src,
  draft = false,
  image = null,
  testId = 'media-source-card',
  linkTestId = 'media-source-link',
}: {
  src: MediaSource;
  /** 조감도면 초안 문장 */
  draft?: boolean;
  /** kogl_1·permission 이미지 경로(public/ 아래). link_only면 null */
  image?: string | null;
  testId?: string;
  linkTestId?: string;
}) {
  const showImage = src.rights !== 'link_only' && !!image;
  return (
    <div className="space-y-0.5 rounded-control border border-border bg-white/70 p-2 text-xs" data-testid={testId} data-rights={src.rights} data-confirmed={src.confirmed ? '1' : '0'}>
      {showImage && (
        <img src={`/${image!.replace(/^public\//, '')}`} loading="lazy" decoding="async" alt={src.title} className="mb-1 w-full rounded" data-testid="media-source-image" />
      )}
      <p className="text-ink-muted">
        <span data-role="name" data-proper-noun="">
          {src.org}
        </span>
        {!src.confirmed && (
          <span className="ml-1 rounded-chip bg-warn-bg px-1 text-warn-text" data-testid="media-source-unconfirmed">
            {C.unconfirmed}
          </span>
        )}
      </p>
      <p className="font-semibold text-ink" data-role="name" data-proper-noun="">
        {src.title}
      </p>
      <p className="text-ink-muted" data-role="name">
        {src.date ? src.date.replaceAll('-', '.') : C.noDate}
      </p>
      <a href={src.url} target="_blank" rel="noopener noreferrer" className="inline-block font-semibold text-brand-indigo underline" data-testid={linkTestId}>
        {C.open}
      </a>
      {!showImage && (
        <p className="text-ink-muted" data-testid="media-source-image-note">
          {C.imageNote}
        </p>
      )}
      {draft && (
        <p className="text-ink-muted" data-testid="media-source-draft">
          {C.draftNote}
        </p>
      )}
    </div>
  );
}
