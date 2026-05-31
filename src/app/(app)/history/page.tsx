import Link from "next/link";
import { eq, desc } from "drizzle-orm";
import { db } from "@/db";
import { messages, senderNumbers } from "@/db/schema";
import { requireUser } from "@/lib/dal";
import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const STATUS_LABEL: Record<string, string> = {
  pending: "대기",
  sending: "발송중",
  sent: "발송완료",
  scheduled: "예약",
  failed: "실패",
  canceled: "취소",
};

function fmt(d: Date | null) {
  if (!d) return "-";
  return new Date(d).toLocaleString("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function HistoryPage() {
  const user = await requireUser();

  const rows = await db
    .select({
      id: messages.id,
      type: messages.type,
      body: messages.body,
      status: messages.status,
      recipientCount: messages.recipientCount,
      successCount: messages.successCount,
      failCount: messages.failCount,
      creditUsed: messages.creditUsed,
      createdAt: messages.createdAt,
      solapiGroupId: messages.solapiGroupId,
      senderNumber: senderNumbers.number,
    })
    .from(messages)
    .leftJoin(senderNumbers, eq(messages.senderNumberId, senderNumbers.id))
    .where(eq(messages.userId, user.id))
    .orderBy(desc(messages.createdAt));

  return (
    <div>
      <PageHeader title="발송 내역" description="과거 발송 기록 조회" />

      {rows.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">발송 내역이 없습니다</CardTitle>
            <CardDescription>
              메세지 보내기에서 첫 문자를 발송해 보세요.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-[var(--muted-foreground)]">
                  <th className="px-4 py-3 font-medium">일시</th>
                  <th className="px-4 py-3 font-medium">발신번호</th>
                  <th className="px-4 py-3 font-medium">유형</th>
                  <th className="px-4 py-3 font-medium">내용</th>
                  <th className="px-4 py-3 font-medium">수신/성공/실패</th>
                  <th className="px-4 py-3 font-medium">차감</th>
                  <th className="px-4 py-3 font-medium">상태</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b last:border-0 hover:bg-[var(--muted,#f8fafc)]"
                  >
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {fmt(r.createdAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {r.senderNumber ?? "-"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="secondary">{r.type}</Badge>
                        {r.solapiGroupId?.startsWith("mock_") && (
                          <Badge variant="outline">테스트</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/history/${r.id}`}
                        className="block max-w-[20ch] truncate text-[var(--primary)] hover:underline"
                      >
                        {r.body}
                      </Link>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {r.recipientCount} / {r.successCount} / {r.failCount}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{r.creditUsed}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          r.status === "sent"
                            ? "success"
                            : r.status === "failed"
                            ? "destructive"
                            : "secondary"
                        }
                      >
                        {STATUS_LABEL[r.status] ?? r.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
