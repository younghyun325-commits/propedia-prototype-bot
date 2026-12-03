/**
 * P54 public/data/persona-rules.json 로더(같은 출처 정적 파일, 1회 캐시). 단지 카드 "나에게 중요한 것"을 펼칠 때 받는다(첫 화면 묶음에 넣지 않음).
 */
import { createJsonLoader } from './loadJson';
import { PersonaRulesFileSchema, type PersonaRulesFile } from './personaRules';

export const personaRulesLoader = createJsonLoader<PersonaRulesFile>('/data/persona-rules.json', PersonaRulesFileSchema, 'persona-rules.json');
