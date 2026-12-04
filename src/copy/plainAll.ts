/**
 * 새 디자인 문구 모음(시험·사전 검사·전시용) — 공용·질문·직접 고르기(src/copy/plain.ts) + 홈·로그인·가져오기(화면 묶음별 파일, D412).
 * 화면 코드는 이 파일을 쓰지 않는다(모든 문구가 한 묶음에 들어가므로) — 자기 화면 문구 파일만.
 */
import { plain } from './plain';
import { plainHome } from './plainHome';
import { plainImport } from './plainImport';
import { plainList } from './plainList';
import { plainLogin } from './plainLogin';
import { plainDetail } from './plainDetail';
import { plainCheck } from './plainCheck';
import { plainTools } from './plainTools';

export const plainAll = { ...plain, home: plainHome, login: plainLogin, import: plainImport, list: plainList, listDetail: plainDetail, check: plainCheck, tools: plainTools } as const;
