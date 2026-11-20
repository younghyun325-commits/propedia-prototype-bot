import containerQueries from '@tailwindcss/container-queries';
/** @type {import('tailwindcss').Config} */
// 색·크기 값은 docs/mockups/S01·S02.png 픽셀을 직접 샘플링해 정했다. (목업에서 추출)
// 목업 PNG는 5760×3240(= 1920×1080 화면의 3배)이라 px 값은 1920 폭 기준으로 환산했다.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#5B3CAD', // 버튼 그라데이션 중간·토글 켜짐 (목업에서 추출)
          from: '#4BABE2', // 그라데이션 시작(하늘색) (목업에서 추출)
          to: '#782692', // 그라데이션 끝(보라) (목업에서 추출)
          ink: '#45267E', // STEP 배지 글자·선택 칩 글자·강조 금액 (목업에서 추출)
          border: '#723CA9', // 선택 상태 테두리 (목업에서 추출)
          soft: '#F4EFF8', // 선택 칩·배지 배경 (목업에서 추출)
          softer: '#EFEAF4', // 사이드바 하위 항목 활성 배경 (목업에서 추출)
          'soft-blue': '#EFF9FF', // 연한 그라데이션 시작 (목업에서 추출)
        },
        surface: {
          DEFAULT: '#FAFAFB', // 사이드바·안내 상자 배경 (목업에서 추출)
          card: '#FFFFFF',
        },
        border: '#E7E7EB', // 카드 테두리·구분선 (목업에서 추출)
        // P13: ink·ink.muted는 CSS 변수 + 기본값(앱 색 그대로). 지도(.map-scope) 안에서만 원본 지도 값으로 바뀐다(src/features/map/styles/map.css)
        ink: {
          DEFAULT: 'rgb(var(--ink-rgb, 31 35 40) / <alpha-value>)', // #1F2328 제목·본문 (목업에서 추출)
          sub: '#5B6270', // 제목 아래 설명 (목업에서 추출)
          muted: 'rgb(var(--ink-muted-rgb, 107 114 128) / <alpha-value>)', // #6B7280 보조 문구·섹션 라벨 (목업에서 추출)
        },
        // P13 지도 이식(원본 web/src/styles/tokens.css @theme). 지도 코드에서만 쓴다
        brand: {
          sky: '#4ab2e6',
          blue: '#5171c5',
          indigo: '#5d34a9',
          purple: '#6e289e',
          plum: '#7a2690',
        },
        layer: {
          project: '#5d34a9',
          apartment: '#e0567a',
          regulation: '#eda100',
          'regulation-line': '#b07a00',
          ref: '#5b6270',
        },
        warn: {
          DEFAULT: '#8a5a00', // P13 지도 '확인 전' 배지 글자(원본 --color-warn)
          bg: '#FFF6E5', // "예시 값" 배지 배경 (목업에서 추출)
          text: '#9A6200', // "예시 값" 배지 글자 (목업에서 추출)
          border: '#F2DDB0', // 경고 상자 테두리 (P4 추가, S05·S07 목업 경고 상자에서 추정)
          dot: '#B8860B', // 부족한 금액 점·글자 (P4 추가, S09 목업에서 추정)
        },
        // S09 조달 막대(P4 추가, S09 목업에서 추정)
        chart: {
          equity: '#5B3CAD', // 자기자본 = primary
          mortgage: '#4BABE2', // 주담대 = primary.from
          credit: '#B9A3E0', // 신용대출(연보라)
        },
        ok: '#059669', // 완료·저장 체크 (P4 추가, 기존 emerald-600 대신 이름 붙임)
      },
      backgroundImage: {
        // 주 버튼·진행 바 (목업에서 추출)
        'primary-gradient': 'linear-gradient(90deg, #4BABE2 0%, #5B3CAD 55%, #782692 100%)',
        // 자기자본 합계 상자 배경 (목업에서 추출)
        'primary-soft-gradient': 'linear-gradient(90deg, #EFF9FF 0%, #F5ECF6 100%)',
      },
      fontFamily: {
        sans: [
          'Pretendard Variable',
          'Pretendard',
          '-apple-system',
          'BlinkMacSystemFont',
          'system-ui',
          'Apple SD Gothic Neo',
          'Malgun Gothic',
          'sans-serif',
        ],
      },
      // P28 글자 크기(요청 1): Tailwind 기본보다 한 단계 크게, 값마다 --font-scale(보통 1·크게 1.125·아주 크게 1.25, src/store/uiPrefs.ts)을 곱한다.
      // 여백(spacing)은 바꾸지 않는다. 가장 작은 글자 13px(tests/p28-font-min). 3xl·4xl은 큰 숫자 자리(P27까지 text-[34px]·text-[40px]).
      fontSize: {
        xs: ['calc(0.8125rem * var(--font-scale, 1))', { lineHeight: '1.5' }], // 13px (기본 12)
        sm: ['calc(0.9375rem * var(--font-scale, 1))', { lineHeight: '1.55' }], // 15px (기본 14)
        base: ['calc(1.0625rem * var(--font-scale, 1))', { lineHeight: '1.6' }], // 17px (기본 16)
        lg: ['calc(1.1875rem * var(--font-scale, 1))', { lineHeight: '1.55' }], // 19px (기본 18)
        xl: ['calc(1.3125rem * var(--font-scale, 1))', { lineHeight: '1.5' }], // 21px (기본 20)
        '2xl': ['calc(1.625rem * var(--font-scale, 1))', { lineHeight: '1.4' }], // 26px (기본 24)
        '3xl': ['calc(2.125rem * var(--font-scale, 1))', { lineHeight: '1.3' }], // 34px (기본 30)
        '4xl': ['calc(2.5rem * var(--font-scale, 1))', { lineHeight: '1.25' }], // 40px (기본 36)
        title: ['calc(2rem * var(--font-scale, 1))', { lineHeight: '1.3', fontWeight: '700' }], // 화면 제목 32px (P27까지 30px, 목업에서 추출)
        lead: ['calc(1.1875rem * var(--font-scale, 1))', { lineHeight: '1.6' }], // 제목 아래 설명 19px (P27까지 17px)
        badge: ['calc(0.8125rem * var(--font-scale, 1))', { lineHeight: '1.4' }], // STEP 배지 13px
      },
      // P13 지도 코드의 불투명도 /8·/12 (Tailwind v4는 임의 숫자, v3는 눈금만)
      opacity: { 8: '0.08', 12: '0.12', 62: '0.62' },
      borderRadius: {
        card: '8px', // 카드 모서리 (목업에서 추출, 추정)
        control: '6px', // 입력·칩·버튼 모서리 (목업에서 추출, 추정)
      },
      width: {
        sidebar: '272px', // 좌측 사이드바 (목업에서 추출)
        summary: '380px', // 우측 요약 패널 (목업에서 추출)
      },
      height: {
        topbar: '64px', // 상단 바 (목업에서 추출)
      },
    },
  },
  // P28 패널 너비에 따른 배치(@container, Tailwind 3 호환 0.1.1)
  plugins: [containerQueries],
};
