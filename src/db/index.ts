import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL 환경변수가 설정되지 않았습니다. .env 파일을 확인하세요."
  );
}

// postgres-js 클라이언트.
// - 로컬 Postgres / Neon(pooled) 모두 동일 connection string으로 동작.
// - 서버리스(예: Vercel)에서는 prepare:false 권장.
const globalForDb = globalThis as unknown as {
  pgClient?: ReturnType<typeof postgres>;
};

const client =
  globalForDb.pgClient ??
  postgres(connectionString, { prepare: false, max: 10 });

if (process.env.NODE_ENV !== "production") {
  globalForDb.pgClient = client;
}

export const db = drizzle(client, { schema });
export { schema };
