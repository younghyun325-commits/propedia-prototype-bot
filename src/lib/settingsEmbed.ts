/**
 * P39 A-3 설정 안에 옮긴 계산 화면(S02~S11)의 설명 문단을 결과 숫자 아래 접힌 "어떻게 계산했나요?" 안으로 모으는 자리.
 * 설정 페이지(EmbeddedSteps)가 접힌 섹션 본문 요소를 이 컨텍스트로 내려 주면, 단계 머리 설명(StepHeader)·ⓘ 안내(InfoNote)가
 * 그 요소로 옮겨 그려진다(React portal). 컨텍스트가 없으면(기존 흐름·테스트) 제자리에 그대로 — 계산·문구·숫자는 바뀌지 않는다.
 */
import { createContext, useContext } from 'react';

export const HOW_CALC_TITLE = '어떻게 계산했나요?';

export const SettingsEmbedContext = createContext<HTMLElement | null>(null);
export const useHowCalcTarget = (): HTMLElement | null => useContext(SettingsEmbedContext);
