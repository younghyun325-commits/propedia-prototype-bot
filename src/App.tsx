import { RouterProvider } from 'react-router-dom';
import { createAppRouter } from './router';
import { loadRules } from './data/loadRules';

const router = createAppRouter();

// 앱 시작 시 한 번 불러와 캐시한다. 실패는 화면 상단 안내로 보여 준다.
loadRules().catch(() => {});

export default function App() {
  return <RouterProvider router={router} />;
}
