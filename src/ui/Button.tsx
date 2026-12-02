/** DS1 Button — Figma Button/Primary · Button/Glass. 높이 52(작은 것 44), 글자 Bold 16, 누름 칸 44px 이상. */
import type { ButtonHTMLAttributes } from 'react';
import './tokens.css';
import './Button.css';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'glass';
  size?: 'md' | 'sm';
  /** 가로 폭 꽉 채움 */
  full?: boolean;
}

export default function Button({ variant = 'primary', size = 'md', full = false, type = 'button', className, ...rest }: ButtonProps) {
  const cls = ['pb-button', `pb-button--${variant}`, `pb-button--${size}`, full ? 'pb-button--full' : '', className ?? ''].filter(Boolean).join(' ');
  return <button type={type} className={cls} data-pb="button" {...rest} />;
}
