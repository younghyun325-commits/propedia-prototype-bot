/**
 * 지역·단지 검색 대화상자(Ctrl K) 열림 상태. 저장하지 않는다(persist 없음).
 * mode 's06': S06 "관심 단지의 최근 실거래가 불러오기"에서 열었을 때만 "이 단지로 시세 입력" 버튼을 보인다.
 */
import { create } from 'zustand';

export type SearchMode = 'browse' | 's06';

interface SearchDialogState {
  open: boolean;
  mode: SearchMode;
  openDialog: (mode?: SearchMode) => void;
  close: () => void;
}

export const useSearchDialog = create<SearchDialogState>()((set) => ({
  open: false,
  mode: 'browse',
  openDialog: (mode = 'browse') => set({ open: true, mode }),
  close: () => set({ open: false }),
}));
