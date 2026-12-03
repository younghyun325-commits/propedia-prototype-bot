/**
 * P18 A Ctrl K(⌘K) 단축키와 검색 대화상자 자리. 대화상자 본문(단지 데이터·추정 엔진)은 처음 열 때만 받는다.
 */
import { Suspense, useEffect } from 'react';
import { useSearchDialog } from '../store/searchDialog';
import { SearchDialogLazy } from '../proLazyScreens';

export default function SearchHotkey() {
  const open = useSearchDialog((s) => s.open);
  const openDialog = useSearchDialog((s) => s.openDialog);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openDialog('browse');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openDialog]);
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <SearchDialogLazy.Component />
    </Suspense>
  );
}
