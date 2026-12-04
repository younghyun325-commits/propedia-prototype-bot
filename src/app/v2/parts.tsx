/**
 * DS3 새 화면 작은 조각(새 화면끼리만 씀): 두 줄 제목(한 말만 파랑) · 3D 이모지 그림(public/emoji, 정적 파일·늦게 받기) · 버튼 모양 링크.
 */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import '../../ui/tokens.css';
import '../../ui/Button.css';
import './v2screens.css';

/** 두 줄 제목 — hi가 든 줄에서 그 말만 파랑. h1 하나(글 검사 제목 20자·2줄) */
export function TwoLineTitle({ lines, hi, testId, big = false, center = false }: { lines: readonly string[]; hi: string; testId?: string; big?: boolean; center?: boolean }) {
  const paint = (s: string) => {
    const i = s.indexOf(hi);
    if (i < 0) return s;
    return (
      <>
        {s.slice(0, i)}
        <span className="v2-hi">{hi}</span>
        {s.slice(i + hi.length)}
      </>
    );
  };
  return (
    <h1 className={`v2-title${big ? ' v2-title--big' : ''}${center ? ' v2-title--center' : ''}`} data-testid={testId} tabIndex={-1}>
      {lines.map((l, i) => (
        <span key={i} className="v2-title__line">
          {paint(l)}
        </span>
      ))}
    </h1>
  );
}

export type EmojiName = 'search' | 'robot' | 'clipboard' | 'house' | 'money' | 'metro';

/** 3D 이모지(Microsoft Fluent Emoji, MIT — docs/licenses/fluent-emoji.md). 장식이라 대체 글 없음 */
export function Emoji({ name, size = 72 }: { name: EmojiName; size?: number }) {
  return <img src={`/emoji/${name}.webp`} alt="" width={size} height={size} loading="lazy" decoding="async" className="v2-emoji" data-emoji={name} />;
}

/**
 * DS10 S11(D540) 도움말 "?" — 처음엔 동그란 "?" 단추 하나(읽기 프로그램에는 질문 글), 누르면 질문 글과 개조식 설명(더보기 안 — data-more="body").
 * 처음 보이는 글을 줄이려고 질문 화면 "어떤 걸 골라야 할지 모르겠어요" 같은 도움 줄을 대신한다(내용은 같은 문구).
 */
export { HelpTip } from './HelpTip';

/** 버튼처럼 보이는 링크(새 화면 Button과 같은 모양 — 이동은 링크로) */
export function LinkButton({ to, variant = 'primary', full = false, testId, children }: { to: string; variant?: 'primary' | 'glass'; full?: boolean; testId?: string; children: ReactNode }) {
  return (
    <Link to={to} className={`pb-button pb-button--${variant} pb-button--md v2-linkbtn${full ? ' pb-button--full' : ''}`} data-pb="button" data-testid={testId}>
      {children}
    </Link>
  );
}
