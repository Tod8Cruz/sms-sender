/**
 * DB 연결 문자열(Connection String) 결정.
 *
 * 환경별로 다른 DB를 쓰기 위해 아래 우선순위로 선택한다.
 *   1) DATABASE_URL          — 명시적으로 지정하면 항상 이 값을 사용.
 *                              (Vercel 등 배포 플랫폼에서 단일 변수로 주입할 때)
 *   2) DB_TARGET=prod        — 로컬에서 프로덕션 DB로 마이그레이션할 때.
 *                              (예: `npm run db:migrate:prod`)
 *   3) NODE_ENV=production    — 프로덕션 런타임 → DATABASE_URL_PROD (Neon)
 *   4) 그 외(개발/테스트)     → DATABASE_URL_LOCAL (Docker Postgres)
 *
 * server-only를 import하지 않는다 — drizzle.config.ts(빌드/CLI)에서도 쓰기 때문.
 */
export function resolveDatabaseUrl(): string {
  const explicit = process.env.DATABASE_URL?.trim();
  if (explicit) return explicit;

  const useProd =
    process.env.DB_TARGET === "prod" ||
    process.env.NODE_ENV === "production";

  const url = (
    useProd
      ? process.env.DATABASE_URL_PROD
      : process.env.DATABASE_URL_LOCAL
  )?.trim();

  if (!url) {
    const missing = useProd ? "DATABASE_URL_PROD" : "DATABASE_URL_LOCAL";
    throw new Error(
      `${missing} 환경변수가 설정되지 않았습니다. .env 파일을 확인하세요. ` +
        `(또는 DATABASE_URL 을 직접 지정하세요.)`
    );
  }
  return url;
}
