"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { senderNumbers, senderDocuments, senderStatusLogs } from "@/db/schema";
import { requireUser } from "@/lib/dal";
import { saveUpload, ALLOWED_MIME, MAX_FILE_BYTES } from "@/lib/storage";
import type { FormState } from "@/lib/sender";

const phoneSchema = z
  .string()
  .trim()
  .regex(/^0\d{1,2}-?\d{3,4}-?\d{4}$/, "올바른 전화번호 형식이 아닙니다. (예: 010-1234-5678)");

function validateFile(
  file: File | null,
  required: boolean,
  label: string
): string | null {
  if (!file || file.size === 0) {
    return required ? `${label} 파일을 첨부하세요.` : null;
  }
  if (!ALLOWED_MIME.includes(file.type)) {
    return `${label}: PDF / JPG / PNG 파일만 업로드할 수 있습니다.`;
  }
  if (file.size > MAX_FILE_BYTES) {
    return `${label}: 파일 크기는 10MB 이하여야 합니다.`;
  }
  return null;
}

/** 신규 발신번호 등록 + 서류 업로드. PRD §4.2 */
export async function registerSenderAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const user = await requireUser();

  const parsed = phoneSchema.safeParse(String(formData.get("number") ?? ""));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "전화번호를 확인하세요." };
  }
  const number = parsed.data.replace(/-/g, "");

  const proof = formData.get("proof") as File | null;
  const extra = formData.get("extra") as File | null;

  const proofError = validateFile(proof, true, "통신사실증명원");
  if (proofError) return { error: proofError };
  const extraError = validateFile(extra, false, "기타 증빙");
  if (extraError) return { error: extraError };

  // 동일 번호가 반려가 아닌 상태로 이미 있으면 중복 등록 차단
  const existing = await db
    .select({ status: senderNumbers.status })
    .from(senderNumbers)
    .where(and(eq(senderNumbers.userId, user.id), eq(senderNumbers.number, number)))
    .limit(1);
  if (existing.length > 0 && existing[0].status !== "rejected") {
    return { error: "이미 등록된 발신번호입니다. 아래 목록에서 상태를 확인하세요." };
  }

  const proofUrl = await saveUpload(proof as File);
  const extraUrl = extra && extra.size > 0 ? await saveUpload(extra) : null;

  await db.transaction(async (tx) => {
    const [sn] = await tx
      .insert(senderNumbers)
      .values({ userId: user.id, number, status: "submitted" })
      .returning({ id: senderNumbers.id });

    await tx.insert(senderDocuments).values({
      senderNumberId: sn.id,
      kind: "통신사실증명원",
      fileUrl: proofUrl,
    });
    if (extraUrl) {
      await tx.insert(senderDocuments).values({
        senderNumberId: sn.id,
        kind: "기타",
        fileUrl: extraUrl,
      });
    }
    await tx.insert(senderStatusLogs).values({
      senderNumberId: sn.id,
      fromStatus: null,
      toStatus: "submitted",
      memo: "사용자 등록 신청",
    });
  });

  revalidatePath("/sender-numbers");
  revalidatePath("/dashboard");
  return {
    success: "발신번호 등록 신청이 접수되었습니다. 관리자 승인을 기다려 주세요.",
  };
}

/** 반려된 발신번호 재제출(새 서류 첨부 → 신청중으로 복귀). PRD §4.2 */
export async function resubmitSenderAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const user = await requireUser();

  const senderNumberId = Number(formData.get("senderNumberId"));
  if (!Number.isInteger(senderNumberId)) {
    return { error: "잘못된 요청입니다." };
  }

  const proof = formData.get("proof") as File | null;
  const proofError = validateFile(proof, true, "통신사실증명원");
  if (proofError) return { error: proofError };

  const [sn] = await db
    .select()
    .from(senderNumbers)
    .where(and(eq(senderNumbers.id, senderNumberId), eq(senderNumbers.userId, user.id)))
    .limit(1);
  if (!sn) return { error: "발신번호를 찾을 수 없습니다." };
  if (sn.status !== "rejected") {
    return { error: "반려된 발신번호만 재제출할 수 있습니다." };
  }

  const proofUrl = await saveUpload(proof as File);

  await db.transaction(async (tx) => {
    await tx.insert(senderDocuments).values({
      senderNumberId,
      kind: "통신사실증명원",
      fileUrl: proofUrl,
    });
    await tx
      .update(senderNumbers)
      .set({ status: "submitted", rejectReason: null })
      .where(eq(senderNumbers.id, senderNumberId));
    await tx.insert(senderStatusLogs).values({
      senderNumberId,
      fromStatus: "rejected",
      toStatus: "submitted",
      memo: "사용자 재제출",
    });
  });

  revalidatePath("/sender-numbers");
  revalidatePath("/dashboard");
  return { success: "재제출이 접수되었습니다. 관리자 승인을 기다려 주세요." };
}
