/**
 * 지역·단지 검색 대화상자(Ctrl K) 열림 상태. 저장하지 않는다(persist 없음).
 * mode 's06': S06 "관심 단지의 최근 실거래가 불러오기"에서 열었을 때만 "이 단지로 시세 입력" 버튼을 보인다.
 * mode 's12': S12 단지 목록에서 단지를 눌렀을 때. 그 단지 요약을 바로 열고
 *   "이 단지로 자금 계획 다시 보기"(S06으로 이동, 단지 선택 유지)를 보인다.
 */
import { create } from 'zustand';
import type { AreaBand, OfficetelBand } from '../engine/areaBand';

export type SearchMode = 'browse' | 's06' | 's12';

interface SearchDialogState {
  open: boolean;
  mode: SearchMode;
  /** 바로 열 단지(s12) */
  complexId: string | null;
  band: AreaBand | OfficetelBand | null;
  openDialog: (
    mode?: SearchMode,
    pick?: { complexId: string; band?: AreaBand | OfficetelBand },
  ) => void;
  close: () => void;
}

export const useSearchDialog = create<SearchDialogState>()((set) => ({
  open: false,
  mode: 'browse',
  complexId: null,
  band: null,
  openDialog: (mode = 'browse', pick) =>
    set({ open: true, mode, complexId: pick?.complexId ?? null, band: pick?.band ?? null }),
  close: () => set({ open: false, complexId: null, band: null }),
}));
