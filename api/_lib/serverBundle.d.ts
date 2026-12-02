/**
 * A08 api/_lib/serverBundle.js(생성 파일, npm run build:server)의 타입. 실제 처리는 src/server/entry.ts·handlers/*.
 */
export type ServerRoute = 'me' | 'check-create' | 'ops-call-result' | 'ops-brokers' | 'pay-create-order' | 'pay-confirm' | 'ops-refund' | 'feedback' | 'ops-feedback' | 'test-event' | 'invite-redeem';
export declare function handleServerFromEnv(req: Request, env: Record<string, string | undefined>, route: ServerRoute | 'health'): Promise<Response>;
