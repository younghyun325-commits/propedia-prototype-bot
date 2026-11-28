// P63-2 결정 C: zod가 new Function을 쓰지 않게(막는 CSP 준비) — 다른 import보다 먼저
import './lib/zodJitless';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Pretendard: npm 패키지의 woff2(dynamic subset)를 Vite가 번들한다. 폰트 CDN을 쓰지 않는다.
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './index.css';
import App from './App';
import { initUiPrefs } from './store/uiPrefs';

// P28 저장된 글자 배율을 첫 그림 전에 <html>에 건다
initUiPrefs();

const root = document.getElementById('root');
if (!root) throw new Error('#root 요소가 없습니다');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
