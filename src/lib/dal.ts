import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, creditAccounts } from "@/db/schema";
import { getSessionFromCookie } from "@/lib/session";

/**
 * 현재 세션을 검증하고 사용자 정보를 반환한다.
 * React cache로 단일 렌더 패스 동안 메모이즈된다.
 */
export const verifySession = cache(async () => {
  const session = await getSessionFromCookie();
  if (!session?.userId) return null;

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
    })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user) return null;
  return user;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof verifySession>>>;

/** 로그인 필수. 미인증 시 /login으로 리다이렉트. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await verifySession();
  if (!user) redirect("/login");
  return user;
}

/** 관리자 필수. 비관리자/미인증 시 리다이렉트. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await verifySession();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}

/** 사용자의 크레딧 잔액 조회 (계정이 없으면 0). */
export const getCreditBalance = cache(async (userId: number) => {
  const [account] = await db
    .select({ balance: creditAccounts.balance })
    .from(creditAccounts)
    .where(eq(creditAccounts.userId, userId))
    .limit(1);
  return account?.balance ?? 0;
});
