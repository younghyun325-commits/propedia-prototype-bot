/**
 * P37 F 가상 예시 모드를 켤지 정하기(vite.config.ts가 쓴다, tests/p37-fixture-guard).
 * 화면 검사용 빌드(mode review, npm run build:review) + VITE_FUTURE_FIXTURE=1(.env.review)일 때만 켠다.
 * 배포 빌드(mode production)·개발 서버·테스트에서는 값이 있어도 켜지 않는다.
 */
import path from 'node:path';

export const REVIEW_BUILD_MODE = 'review';

export function futureFixtureOn(mode: string, env: Readonly<Record<string, string | undefined>>): boolean {
  return mode === REVIEW_BUILD_MODE && env.VITE_FUTURE_FIXTURE === '1';
}

/** 가상 자료 원본(npm run future:fixture가 만듦)과 dist-review/data/gangnam/에 넣는 파일 */
export const FUTURE_FIXTURE_SRC_DIR = path.join('tests', 'fixtures', 'future-view', 'out');
export const FUTURE_FIXTURE_FILES = ['future-projects.fixture.json', 'future-buildings.fixture.geojson', 'gosi-feed-inbox.fixture.json'] as const;
/** P60 가상 계획 모형(npm run build:massing -- --fixture가 만듦) → dist-review/data/massing/ */
export const MASSING_FIXTURE_SRC_DIR = path.join('tests', 'fixtures', 'future-view', 'out', 'massing');
