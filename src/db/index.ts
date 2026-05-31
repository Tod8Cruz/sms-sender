import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { resolveDatabaseUrl } from "./url";

// postgres-js 클라이언트 — 첫 쿼리 시점에 lazy 초기화한다.
// 이렇게 하지 않으면 import 시점(= next build의 page-data 수집)에서
// 연결 문자열을 요구하게 되어, 프로덕션 빌드 머신에 DB URL이 없으면 빌드가 깨진다.
// - 로컬 Postgres / Neon(pooled) 모두 동일 connection string으로 동작.
// - 서버리스(예: Vercel)에서는 prepare:false 권장.
const globalForDb = globalThis as unknown as {
  pgClient?: ReturnType<typeof postgres>;
  drizzleDb?: ReturnType<typeof drizzle<typeof schema>>;
};

function createDb() {
  const client =
    globalForDb.pgClient ??
    postgres(resolveDatabaseUrl(), { prepare: false, max: 10 });
  if (process.env.NODE_ENV !== "production") {
    globalForDb.pgClient = client;
  }
  return drizzle(client, { schema });
}

function getDb() {
  if (!globalForDb.drizzleDb) {
    globalForDb.drizzleDb = createDb();
  }
  return globalForDb.drizzleDb;
}

// 기존 `import { db }` 사용처를 유지하기 위해 Proxy로 노출.
// 실제 연결은 db의 메서드를 처음 호출(접근)할 때 생성된다.
export const db = new Proxy({} as ReturnType<typeof drizzle<typeof schema>>, {
  get(_target, prop, receiver) {
    return Reflect.get(getDb(), prop, receiver);
  },
});

export { schema };
