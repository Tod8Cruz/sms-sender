"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { senderNumbers, senderStatusLogs } from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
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

  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath("/sender-numbers");
  return { success: `상태를 '${toStatus}'(으)로 변경했습니다.` };
}
