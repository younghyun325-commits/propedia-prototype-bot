/** DS1 Logo — Figma Logo 3종(앱 아이콘 · 가로 로고 색 · 가로 로고 흰색). public/brand/*.webp, 대체 글 "propedia". */
import { LOGO_FILES, type LogoVariant } from './logoFiles';
import './tokens.css';

export default function Logo({ variant = 'wordmark', height = 28 }: { variant?: LogoVariant; height?: number }) {
  const f = LOGO_FILES[variant];
  return <img src={f.src} alt="propedia" height={height} width={Math.round(height * f.ratio)} decoding="async" data-pb="logo" style={{ display: 'block' }} />;
}
