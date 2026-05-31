"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Check, Sparkles } from "lucide-react";
import { CREDIT_PACKAGES, type CreditPackageId } from "@/lib/constants";
import { chargePackage, type ChargeResult } from "./actions";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function BillingClient() {
  const [selected, setSelected] = useState<CreditPackageId>(
    CREDIT_PACKAGES[1].id
  );
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ChargeResult | null>(null);
  const router = useRouter();

  const pkg = CREDIT_PACKAGES.find((p) => p.id === selected)!;
  const total = pkg.credits + pkg.bonus;

  function pay() {
    setResult(null);
    startTransition(async () => {
      const res = await chargePackage(selected);
      setResult(res);
      if (res.ok) router.refresh(); // 잔액/거래내역 갱신
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">크레딧 충전</CardTitle>
        <CardDescription>
          패키지를 선택하고 결제하면 즉시 크레딧이 반영됩니다. (목업 결제 —
          실제 청구 없음)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CREDIT_PACKAGES.map((p) => {
            const active = p.id === selected;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelected(p.id)}
                className={`relative rounded-lg border p-4 text-left transition ${
                  active
                    ? "border-slate-900 ring-2 ring-slate-900/10"
                    : "border-[var(--border,#e5e7eb)] hover:border-slate-400"
                }`}
              >
                {active && (
                  <Check className="absolute right-3 top-3 size-4 text-slate-900" />
                )}
                <div className="text-sm font-medium">{p.label}</div>
                <div className="mt-1 text-2xl font-bold">
                  {p.credits.toLocaleString()}
                </div>
                {p.bonus > 0 && (
                  <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                    <Sparkles className="size-3" />+{p.bonus} 보너스
                  </div>
                )}
                <div className="mt-2 text-sm text-slate-500">
                  {p.priceKrw.toLocaleString()}원
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-4 text-sm">
          <div>
            <span className="text-slate-500">충전 크레딧 </span>
            <span className="font-semibold">
              {total.toLocaleString()}
            </span>
            {pkg.bonus > 0 && (
              <span className="text-slate-500">
                {" "}
                ({pkg.credits.toLocaleString()} + 보너스 {pkg.bonus})
              </span>
            )}
            <span className="mx-2 text-slate-300">·</span>
            <span className="text-slate-500">결제 </span>
            <span className="font-semibold">
              {pkg.priceKrw.toLocaleString()}원
            </span>
          </div>
          <Button onClick={pay} disabled={pending}>
            <CreditCard className="size-4" />
            {pending ? "처리 중..." : "결제하기 (목업)"}
          </Button>
        </div>

        {result && !result.ok && (
          <p className="rounded bg-red-50 p-2 text-xs text-red-700">
            {result.error}
          </p>
        )}
        {result && result.ok && (
          <p className="rounded bg-emerald-50 p-3 text-xs text-emerald-800">
            <span className="font-medium">
              충전 완료 +{result.added.toLocaleString()} 크레딧
            </span>{" "}
            · 현재 잔액 {result.balance.toLocaleString()}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
