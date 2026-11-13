import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Pretendard: npm 패키지의 woff2(dynamic subset)를 Vite가 번들한다. 폰트 CDN을 쓰지 않는다.
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './index.css';
import App from './App';

const root = document.getElementById('root');
if (!root) throw new Error('#root 요소가 없습니다');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
