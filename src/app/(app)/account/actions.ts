"use server";

import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/dal";
import type { FormState } from "@/lib/sender";

const passwordSchema = z
  .object({
    current: z.string().min(1, "현재 비밀번호를 입력하세요."),
    next: z.string().min(8, "새 비밀번호는 8자 이상이어야 합니다."),
    confirm: z.string().min(1, "새 비밀번호 확인을 입력하세요."),
  })
  .refine((d) => d.next === d.confirm, {
    message: "새 비밀번호가 일치하지 않습니다.",
  })
  .refine((d) => d.current !== d.next, {
    message: "새 비밀번호가 현재 비밀번호와 동일합니다.",
  });

/** 로그인한 사용자가 자신의 비밀번호를 변경한다. */
export async function changePasswordAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const user = await requireUser();

  const parsed = passwordSchema.safeParse({
    current: String(formData.get("current") ?? ""),
    next: String(formData.get("next") ?? ""),
    confirm: String(formData.get("confirm") ?? ""),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "입력값을 확인하세요." };
  }

  const [row] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  if (!row || !(await bcrypt.compare(parsed.data.current, row.passwordHash))) {
    return { error: "현재 비밀번호가 올바르지 않습니다." };
  }

  const passwordHash = await bcrypt.hash(parsed.data.next, 10);
  await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));

  return { success: "비밀번호가 변경되었습니다." };
}
