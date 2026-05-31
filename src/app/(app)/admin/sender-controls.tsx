"use client";

import { useActionState, useState } from "react";
import { updateSenderStatusAction } from "./actions";
import {
  ADMIN_ASSIGNABLE_STATUSES,
  SENDER_STATUS_LABEL,
  type FormState,
  type SenderStatus,
} from "@/lib/sender";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const selectClass =
  "flex h-10 w-full rounded-md border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]";
const textareaClass =
  "flex min-h-16 w-full rounded-md border border-[var(--input)] bg-[var(--background)] px-3 py-2 text-sm placeholder:text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]";

export function SenderStatusControls({
  senderNumberId,
  current,
}: {
  senderNumberId: number;
  current: SenderStatus;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    updateSenderStatusAction,
    undefined
  );
  const [target, setTarget] = useState<SenderStatus>(current);

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="senderNumberId" value={senderNumberId} />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`status-${senderNumberId}`} className="text-xs">
            변경할 상태
          </Label>
          <select
            id={`status-${senderNumberId}`}
            name="toStatus"
            value={target}
            onChange={(e) => setTarget(e.target.value as SenderStatus)}
            className={selectClass}
          >
            {ADMIN_ASSIGNABLE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {SENDER_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {target === "rejected" && (
        <div className="space-y-1.5">
          <Label htmlFor={`reason-${senderNumberId}`} className="text-xs">
            반려 사유 <span className="text-[var(--destructive)]">*</span>
          </Label>
          <textarea
            id={`reason-${senderNumberId}`}
            name="rejectReason"
            placeholder="사용자에게 표시될 반려 사유를 입력하세요."
            className={textareaClass}
          />
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={`memo-${senderNumberId}`} className="text-xs">
          관리자 메모 (선택)
        </Label>
        <textarea
          id={`memo-${senderNumberId}`}
          name="adminMemo"
          placeholder="내부 메모 / 처리 이력에 남길 내용"
          className={textareaClass}
        />
      </div>

      {state?.error && (
        <p className="text-sm text-[var(--destructive)]">{state.error}</p>
      )}
      {state?.success && (
        <p className="text-sm text-emerald-600">{state.success}</p>
      )}

      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "처리 중..." : "상태 변경"}
      </Button>
    </form>
  );
}
