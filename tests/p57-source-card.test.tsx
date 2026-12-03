/**
 * P57 5-1 출처 카드: 기관·제목·날짜(없으면 "날짜 미상")·[원문에서 보기 ↗](새 탭·noopener noreferrer)·회색 한 줄·'확인 전' 배지·조감도 초안 문장, 이미지 없음(link_only).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import SourceCard from '../src/components/media/SourceCard';
import { RenderingsBody } from '../src/features/map/future/FutureCard';
import { MEDIA_COPY } from '../src/domain/media';

afterEach(cleanup);
const SRC = { title: '은마아파트 재건축 정비계획 결정', org: '서울특별시', date: '2025-01-02', url: 'https://news.seoul.go.kr/citybuild/archives/1', rights: 'link_only' as const, confirmed: true };

describe('P57 출처 카드', () => {
  it('칸: 기관·제목·날짜·원문 링크(새 탭·rel)·회색 한 줄, 이미지 없음', () => {
    render(<SourceCard src={SRC} />);
    const c = screen.getByTestId('media-source-card');
    expect(c.textContent).toContain('서울특별시');
    expect(c.textContent).toContain(SRC.title);
    expect(c.textContent).toContain('2025.01.02');
    const a = screen.getByTestId('media-source-link');
    expect(a.textContent).toBe(MEDIA_COPY.open);
    expect(a.getAttribute('href')).toBe(SRC.url);
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.getByTestId('media-source-image-note').textContent).toBe('이미지는 원문에서 보세요. 권리 때문에 여기에 싣지 않아요.');
    expect(document.querySelectorAll('img')).toHaveLength(0);
    expect(screen.queryByTestId('media-source-unconfirmed')).toBeNull();
    expect(screen.queryByTestId('media-source-draft')).toBeNull();
  });
  it('날짜 없으면 "날짜 미상", 확인 전이면 배지, 조감도면 초안 문장', () => {
    render(<SourceCard src={{ ...SRC, date: null, confirmed: false }} draft />);
    expect(screen.getByTestId('media-source-card').textContent).toContain('날짜 미상');
    expect(screen.getByTestId('media-source-unconfirmed').textContent).toBe('확인 전');
    expect(screen.getByTestId('media-source-draft').textContent).toBe('용역사가 그린 초안이라 실제와 다를 수 있어요');
  });
  it('사업 카드 조감도 섹션: link_only 기록은 출처 카드(초안 문장·확인 전 배지)', () => {
    render(
      <RenderingsBody
        items={[{ id: 'r1', title: SRC.title, publisher: SRC.org, url: SRC.url, date: null, rights: 'link_only', image: null, permission_scope: null, caption_note: MEDIA_COPY.draftNote, added_by: 'claude', confirmed: false }]}
      />,
    );
    expect(screen.getByTestId('future-rendering').getAttribute('data-rights')).toBe('link_only');
    expect(screen.getByTestId('media-source-unconfirmed')).toBeTruthy();
    expect(screen.getByTestId('media-source-draft')).toBeTruthy();
    expect(screen.getByTestId('future-rendering-link').getAttribute('rel')).toBe('noopener noreferrer');
  });
});
