/** DS1 Logo 파일(public/brand, D394)과 가로:세로 — 파일 실제 크기는 docs/design/figma-v1/README.md */
export type LogoVariant = 'icon' | 'wordmark' | 'white';
export const LOGO_FILES: Record<LogoVariant, { src: string; ratio: number }> = {
  icon: { src: '/brand/app-icon.webp', ratio: 1 },
  wordmark: { src: '/brand/wordmark.webp', ratio: 366 / 96 },
  white: { src: '/brand/wordmark-white.webp', ratio: 366 / 96 },
};
