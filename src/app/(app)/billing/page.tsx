import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { creditTransactions } from "@/db/schema";
import { requireUser, getCreditBalance } from "@/lib/dal";
import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BillingClient } from "./billing-client";

const TX_LABEL: Record<string, string> = {
  grant: "지급",
  charge: "충전",
  refund: "환불",
  deduct: "차감",
};

function fmt(d: Date | null) {
  if (!d) return "-";
  return new Date(d).toLocaleString("ko-KR", {
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function BillingPage() {
  const user = await requireUser();
  const balance = await getCreditBalance(user.id);

  // M4-4: 크레딧 변동 로그(지급/차감/충전/환불) — 최신 50건
  const txs = await db
    .select({
      id: creditTransactions.id,
      type: creditTransactions.type,
      amount: creditTransactions.amount,
      ref: creditTransactions.ref,
      createdAt: creditTransactions.createdAt,
    })
    .from(creditTransactions)
    .where(eq(creditTransactions.userId, user.id))
    .orderBy(desc(creditTransactions.id))
    .limit(50);

  return (
    <div className="space-y-6">
      <PageHeader title="결제 / 충전" description="크레딧 충전 (목업 결제)" />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">현재 잔액</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">{balance.toLocaleString()}</div>
          <p className="mt-1 text-sm text-slate-500">
            크레딧 (SMS 1건 = 1크레딧)
          </p>
        </CardContent>
      </Card>

      <BillingClient />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">크레딧 변동 내역</CardTitle>
          <CardDescription>
            지급 · 충전 · 차감 · 환불 기록 (최신 50건)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {txs.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              변동 내역이 없습니다.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border,#e5e7eb)]">
              {txs.map((t) => {
                const positive = t.amount >= 0;
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <Badge variant={positive ? "default" : "secondary"}>
                        {TX_LABEL[t.type] ?? t.type}
                      </Badge>
                      <span className="text-slate-500">{fmt(t.createdAt)}</span>
                    </div>
                    <span
                      className={`font-semibold tabular-nums ${
                        positive ? "text-emerald-600" : "text-red-600"
                      }`}
                    >
                      {positive ? "+" : ""}
                      {t.amount.toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
