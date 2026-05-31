"use client";

import { useActionState } from "react";
import { updateUserRoleAction } from "./actions";
import type { FormState } from "@/lib/sender";
import { Button } from "@/components/ui/button";

/** 관리자: 단일 사용자 권한(role) 변경 폼(인라인). */
export function RoleControls({
  userId,
  role,
  isSelf,
}: {
  userId: number;
  role: "user" | "admin";
  isSelf: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    updateUserRoleAction,
    undefined
  );

  // 본인 계정은 권한 변경 불가(관리자 잠금 방지).
  if (isSelf) {
    return (
      <span className="text-xs text-[var(--muted-foreground)]">본인</span>
    );
  }

  const nextRole = role === "admin" ? "user" : "admin";

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="role" value={nextRole} />
      <Button
        type="submit"
        size="sm"
        variant={role === "admin" ? "outline" : "secondary"}
        disabled={pending}
      >
        {pending
          ? "처리 중..."
          : role === "admin"
            ? "관리자 해제"
            : "관리자로 지정"}
      </Button>
      {state?.error && (
        <span className="text-xs text-[var(--destructive)]">{state.error}</span>
      )}
      {state?.success && (
        <span className="text-xs text-emerald-600">{state.success}</span>
      )}
    </form>
  );
}
