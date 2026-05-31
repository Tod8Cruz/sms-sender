"use client";

import { useActionState } from "react";
import { registerSenderAction, resubmitSenderAction } from "./actions";
import type { FormState } from "@/lib/sender";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const fileInputClass =
  "block w-full text-sm text-[var(--foreground)] file:mr-3 file:rounded-md file:border-0 file:bg-[var(--secondary)] file:px-3 file:py-2 file:text-sm file:font-medium file:text-[var(--secondary-foreground)] hover:file:opacity-80";

function Message({ state }: { state: FormState }) {
  if (state?.error) {
    return <p className="text-sm text-[var(--destructive)]">{state.error}</p>;
  }
  if (state?.success) {
    return <p className="text-sm text-emerald-600">{state.success}</p>;
  }
  return null;
}

/** 신규 발신번호 등록 폼. */
export function RegisterForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(
    registerSenderAction,
    undefined
  );

  return (
    <form action={action} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="number">발신번호</Label>
        <Input
          id="number"
          name="number"
          inputMode="tel"
          placeholder="010-1234-5678"
          required
        />
        <p className="text-xs text-[var(--muted-foreground)]">
          휴대폰 / 유선 / 070 번호를 입력하세요.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="proof">
          통신사실증명원 <span className="text-[var(--destructive)]">*</span>
        </Label>
        <input
          id="proof"
          name="proof"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          required
          className={fileInputClass}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="extra">기타 증빙 (선택)</Label>
        <input
          id="extra"
          name="extra"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          className={fileInputClass}
        />
        <p className="text-xs text-[var(--muted-foreground)]">
          PDF / JPG / PNG, 파일당 최대 10MB.
        </p>
      </div>

      <Message state={state} />

      <Button type="submit" disabled={pending}>
        {pending ? "신청 중..." : "등록 신청"}
      </Button>
    </form>
  );
}

/** 반려된 발신번호 재제출 폼. */
export function ResubmitForm({ senderNumberId }: { senderNumberId: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    resubmitSenderAction,
    undefined
  );

  return (
    <form action={action} className="mt-3 space-y-3 rounded-lg border border-[var(--border)] p-3">
      <input type="hidden" name="senderNumberId" value={senderNumberId} />
      <div className="space-y-1.5">
        <Label htmlFor={`resubmit-${senderNumberId}`} className="text-xs">
          통신사실증명원 다시 첨부
        </Label>
        <input
          id={`resubmit-${senderNumberId}`}
          name="proof"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          required
          className={fileInputClass}
        />
      </div>
      <Message state={state} />
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "재제출 중..." : "재제출"}
      </Button>
    </form>
  );
}
