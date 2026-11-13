import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-6 text-center font-sans text-ink">
      <p className="text-sm font-medium text-primary-ink">404</p>
      <h1 className="mt-2 text-title">페이지를 찾을 수 없어요</h1>
      <p className="mt-2 text-lead text-ink-sub">주소가 바뀌었거나 없는 페이지예요.</p>
      <Link
        to="/analyze/conditions"
        className="mt-8 rounded-control bg-primary-gradient px-5 py-3 text-[15px] font-medium text-white"
      >
        처음 화면으로
      </Link>
    </div>
  );
}
