"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { senderNumbers, senderStatusLogs, users } from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
import { adjustCredits } from "@/lib/credit";
import {
  ADMIN_ASSIGNABLE_STATUSES,
  type FormState,
  type SenderStatus,
} from "@/lib/sender";

/** 관리자: 발신번호 상태 변경 + 이력 기록. PRD §4.2 */
export async function updateSenderStatusAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const admin = await requireAdmin();

  const id = Number(formData.get("senderNumberId"));
  const toStatus = String(formData.get("toStatus") ?? "") as SenderStatus;
  const rejectReason = String(formData.get("rejectReason") ?? "").trim();
  const adminMemo = String(formData.get("adminMemo") ?? "").trim();

  if (!Number.isInteger(id)) return { error: "잘못된 요청입니다." };
  if (!ADMIN_ASSIGNABLE_STATUSES.includes(toStatus)) {
    return { error: "잘못된 상태값입니다." };
  }
  if (toStatus === "rejected" && !rejectReason) {
    return { error: "반려 사유를 입력하세요." };
  }

  const [sn] = await db
    .select()
    .from(senderNumbers)
    .where(eq(senderNumbers.id, id))
    .limit(1);
  if (!sn) return { error: "발신번호를 찾을 수 없습니다." };

  const fromStatus = sn.status as SenderStatus;
  if (fromStatus === toStatus && !adminMemo) {
    return { error: "이미 해당 상태입니다." };
  }

  await db.transaction(async (tx) => {
    await tx
      .update(senderNumbers)
      .set({
        status: toStatus,
        rejectReason: toStatus === "rejected" ? rejectReason : null,
        adminMemo: adminMemo || sn.adminMemo,
        approvedAt: toStatus === "approved" ? new Date() : sn.approvedAt,
      })
      .where(eq(senderNumbers.id, id));

    await tx.insert(senderStatusLogs).values({
      senderNumberId: id,
      fromStatus,
      toStatus,
      adminId: admin.id,
      memo: adminMemo || (toStatus === "rejected" ? rejectReason : null),
    });
  });

  revalidatePath("/admin/senders");
  revalidatePath("/dashboard");
  revalidatePath("/sender-numbers");
  return { success: `상태를 '${toStatus}'(으)로 변경했습니다.` };
}

/** 관리자: 다른 사용자의 권한(role) 변경. */
export async function updateUserRoleAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const admin = await requireAdmin();

  const userId = Number(formData.get("userId"));
  const role = String(formData.get("role") ?? "");

  if (!Number.isInteger(userId)) return { error: "잘못된 사용자입니다." };
  if (role !== "admin" && role !== "user") {
    return { error: "잘못된 권한값입니다." };
  }
  if (userId === admin.id) {
    return { error: "본인의 권한은 변경할 수 없습니다." };
  }

  const [target] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!target) return { error: "사용자를 찾을 수 없습니다." };
  if (target.role === role) return { error: "이미 해당 권한입니다." };

  await db.update(users).set({ role }).where(eq(users.id, userId));

  revalidatePath("/admin/users");
  return {
    success:
      role === "admin"
        ? "관리자로 변경했습니다."
        : "일반 사용자로 변경했습니다.",
  };
}

/** 관리자: 사용자 크레딧 수동 조정(지급/차감). PRD §4.7 / M4-6(선택) */
export async function adjustUserCreditsAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const admin = await requireAdmin();

  const userId = Number(formData.get("userId"));
  const delta = Number(formData.get("delta"));
  const memo = String(formData.get("memo") ?? "").trim();

  if (!Number.isInteger(userId)) return { error: "잘못된 사용자입니다." };
  if (!Number.isInteger(delta) || delta === 0) {
    return { error: "조정 크레딧은 0이 아닌 정수여야 합니다." };
  }

  const [target] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!target) return { error: "사용자를 찾을 수 없습니다." };

  const ref = `admin:${admin.id}:adjust${memo ? `:${memo}` : ""}`;
  const balance = await adjustCredits(userId, delta, ref);

  revalidatePath("/admin/users");
  revalidatePath("/dashboard");
  return {
    success: `${delta > 0 ? "+" : ""}${delta} 조정 완료 (잔액 ${balance}).`,
  };
}
