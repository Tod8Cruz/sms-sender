import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { creditAccounts, creditTransactions } from "@/db/schema";

// 크레딧 변동의 단일 진입점. PRD §4.7 / M4
// - 모든 변동은 credit_accounts.balance 갱신 + credit_transactions 로그를 함께 기록한다.
// - 차감(deduct)은 잔액이 충분할 때만 원자적으로 처리하고, 부족하면 거부한다.
// - 발송 차감/환불은 메시지 생성과 같은 트랜잭션에서 처리할 수 있도록 executor(tx)를 받는다.

/** db 또는 트랜잭션 핸들. 둘 다 동일한 쿼리 빌더를 노출한다. */
type DbExecutor =
  | typeof db
  | Parameters<Parameters<(typeof db)["transaction"]>[0]>[0];

/**
 * 크레딧을 차감한다. 잔액이 충분할 때만 차감하고 로그를 남긴다.
 * @returns 차감 성공 여부 (false = 잔액 부족)
 */
export async function deductCredits(
  exec: DbExecutor,
  userId: number,
  amount: number,
  ref?: string
): Promise<boolean> {
  if (amount <= 0) return true;

  // balance >= amount 인 행만 갱신 → 동시성 안전(음수 잔액 방지).
  const updated = await exec
    .update(creditAccounts)
    .set({ balance: sql`${creditAccounts.balance} - ${amount}` })
    .where(
      and(eq(creditAccounts.userId, userId), gte(creditAccounts.balance, amount))
    )
    .returning({ balance: creditAccounts.balance });

  if (updated.length === 0) return false; // 잔액 부족(또는 계정 없음)

  await exec.insert(creditTransactions).values({
    userId,
    type: "deduct",
    amount: -amount, // 음수 = 감소
    ref: ref ?? null,
  });
  return true;
}

/** 크레딧을 환불(복원)한다. 접수 실패분 자동 환불 등에 사용. */
export async function refundCredits(
  exec: DbExecutor,
  userId: number,
  amount: number,
  ref?: string
): Promise<void> {
  if (amount <= 0) return;

  await exec
    .update(creditAccounts)
    .set({ balance: sql`${creditAccounts.balance} + ${amount}` })
    .where(eq(creditAccounts.userId, userId));

  await exec.insert(creditTransactions).values({
    userId,
    type: "refund",
    amount,
    ref: ref ?? null,
  });
}

/**
 * 크레딧을 충전한다(목업 결제 반영). 자체 트랜잭션으로 잔액 갱신 + charge 로그 기록.
 * @returns 충전 후 잔액
 */
export async function chargeCredits(
  userId: number,
  amount: number,
  ref?: string
): Promise<number> {
  if (amount <= 0) throw new Error("충전 금액이 올바르지 않습니다.");

  return db.transaction(async (tx) => {
    const updated = await tx
      .update(creditAccounts)
      .set({ balance: sql`${creditAccounts.balance} + ${amount}` })
      .where(eq(creditAccounts.userId, userId))
      .returning({ balance: creditAccounts.balance });

    let balance: number;
    if (updated.length === 0) {
      // 계정이 없으면 생성(가입 후에는 발생하지 않지만 방어적으로 처리).
      const [acc] = await tx
        .insert(creditAccounts)
        .values({ userId, balance: amount })
        .returning({ balance: creditAccounts.balance });
      balance = acc.balance;
    } else {
      balance = updated[0].balance;
    }

    await tx.insert(creditTransactions).values({
      userId,
      type: "charge",
      amount,
      ref: ref ?? null,
    });
    return balance;
  });
}

/**
 * 관리자 수동 조정. delta>0 = 지급(grant), delta<0 = 차감(deduct).
 * 차감 시에도 잔액이 음수가 되지 않도록 0 하한을 적용한다.
 * @returns 조정 후 잔액
 */
export async function adjustCredits(
  userId: number,
  delta: number,
  ref?: string
): Promise<number> {
  if (delta === 0) throw new Error("조정 금액이 0입니다.");

  return db.transaction(async (tx) => {
    const updated = await tx
      .update(creditAccounts)
      .set({
        balance: sql`GREATEST(${creditAccounts.balance} + ${delta}, 0)`,
      })
      .where(eq(creditAccounts.userId, userId))
      .returning({ balance: creditAccounts.balance });

    let balance: number;
    if (updated.length === 0) {
      const [acc] = await tx
        .insert(creditAccounts)
        .values({ userId, balance: Math.max(delta, 0) })
        .returning({ balance: creditAccounts.balance });
      balance = acc.balance;
    } else {
      balance = updated[0].balance;
    }

    await tx.insert(creditTransactions).values({
      userId,
      type: delta > 0 ? "grant" : "deduct",
      amount: delta,
      ref: ref ?? null,
    });
    return balance;
  });
}
