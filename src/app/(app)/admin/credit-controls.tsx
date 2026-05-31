"use client";

import { useActionState } from "react";
import { adjustUserCreditsAction } from "./actions";
import type { FormState } from "@/lib/sender";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** 관리자: 단일 사용자 크레딧 조정 폼(인라인). M4-6 */
export function CreditControls({ userId }: { userId: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    adjustUserCreditsAction,
    undefined
  );

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <Input
        name="delta"
        type="number"
        step={1}
        placeholder="±크레딧"
        className="h-9 w-28"
        aria-label="조정 크레딧"
      />
      <Input
        name="memo"
        placeholder="메모(선택)"
        className="h-9 w-40"
        aria-label="조정 메모"
      />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? "처리 중..." : "조정"}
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
