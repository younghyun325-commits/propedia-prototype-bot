import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'public', 'docs', 'vendor'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended, prettier],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    // P13: 원본 지도(web/, oxlint)에서 옮긴 코드. 최신 값 ref를 렌더 중에 갱신하는 패턴(MapView·Callout)과
    // effect 안 상태 초기화(EvidenceModal·useInfra·MapScreen)를 그대로 옮겼다. React Compiler 전용 규칙 두 개만 이 폴더에서 끈다.
    files: ['src/features/map/**/*.{ts,tsx}'],
    rules: {
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  {
    // A08-2: 서버 전용 코드(비밀 키 — src/server/)를 화면 코드가 가져오지 못하게. 서버 묶음 입구(src/server/**)·테스트·스크립트는 제외
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/server/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/server/supabaseAdmin', '**/server/supabaseAdmin.ts', '**/server/db', '**/server/handlers/*', '**/server/entry'],
              message: '서버 전용 코드(비밀 키)는 화면 코드에서 가져오지 않아요(A08-2).',
            },
          ],
        },
      ],
    },
  },
);
