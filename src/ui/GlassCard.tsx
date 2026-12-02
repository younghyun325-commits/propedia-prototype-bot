/** DS1 GlassCard — Figma Liquid Glass 카드. 유리 토큰(흐림이 안 되면 거의 불투명한 흰 바탕, tokens.css). */
import type { HTMLAttributes, ReactNode } from 'react';
import './tokens.css';
import './GlassCard.css';

export interface GlassCardProps extends HTMLAttributes<HTMLElement> {
  pad?: 'none' | 'sm' | 'md' | 'lg';
  /** card 28px · small 20px */
  radius?: 'card' | 'small';
  as?: 'div' | 'section' | 'article' | 'li' | 'aside';
  children?: ReactNode;
}

export default function GlassCard({ pad = 'md', radius = 'card', as: Tag = 'div', className, ...rest }: GlassCardProps) {
  const cls = ['pb-glass', `pb-glass--pad-${pad}`, `pb-glass--r-${radius}`, className ?? ''].filter(Boolean).join(' ');
  return <Tag className={cls} data-pb="glass-card" {...rest} />;
}
