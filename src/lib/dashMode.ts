/**
 * P38 지도 대시보드 모드 표시. 대시보드(`/`)가 S13 지도 화면을 감쌀 때 true — 지도 안 패널·인스펙터·버튼 묶음이 대시보드 모양으로 그린다.
 * 기존 분석 흐름(S13 /analyze/map, VITE_LEGACY_HOME=1)과 테스트는 false(P37 모양 그대로).
 */
import { createContext, useContext } from 'react';

export const DashModeContext = createContext(false);
export const useDashMode = (): boolean => useContext(DashModeContext);
