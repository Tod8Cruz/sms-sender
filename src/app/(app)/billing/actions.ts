"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/dal";
import { chargeCredits } from "@/lib/credit";
import { CREDIT_PACKAGES, type CreditPackageId } from "@/lib/constants";

export type ChargeResult =
  | { ok: true; added: number; balance: number }
  | { ok: false; error: string };

/**
 * 목업 충전. 패키지 선택 → (실 PG 결제 없이) 즉시 크레딧 반영. PRD §3.3 / M4-5
 * 실제 결제 연동 시 이 함수 앞단에 PG 승인 단계만 추가하면 된다.
 */
export async function chargePackage(
  packageId: CreditPackageId
): Promise<ChargeResult> {
  const user = await requireUser();

  const pkg = CREDIT_PACKAGES.find((p) => p.id === packageId);
  if (!pkg) return { ok: false, error: "존재하지 않는 충전 패키지입니다." };

  const added = pkg.credits + pkg.bonus;
  const balance = await chargeCredits(
    user.id,
    added,
    `charge:${pkg.id}:${pkg.priceKrw}`
  );

  revalidatePath("/billing");
  revalidatePath("/dashboard");
  return { ok: true, added, balance };
}
