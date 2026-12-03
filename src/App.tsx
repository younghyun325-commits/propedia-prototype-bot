import { RouterProvider } from 'react-router-dom';
// DS9 P0(D526): 운영 라우터는 `/pro` 표를 처음 그 주소를 열 때 붙인다(첫 화면 묶음에 넣지 않음)
import { createAppRouter } from './appRouter';
import { loadRules } from './data/loadRules';
import { applyHostMeta } from './lib/hostMeta';

const router = createAppRouter();

// P63-2b 결정 A canonical(늘)·noindex(옛 주소만) — 처음 한 번 + 화면을 옮길 때마다 경로를 맞춘다
applyHostMeta();
router.subscribe((s) => applyHostMeta(document, { hostname: window.location.hostname, pathname: s.location.pathname }));

// 앱 시작 시 한 번 불러와 캐시한다. 실패는 화면 상단 안내로 보여 준다.
loadRules().catch(() => {});

export default function App() {
  return <RouterProvider router={router} />;
}
