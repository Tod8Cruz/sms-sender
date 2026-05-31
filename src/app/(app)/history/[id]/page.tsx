import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { messages, messageRecipients, senderNumbers } from "@/db/schema";
import { requireUser } from "@/lib/dal";
import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const RCPT_STATUS_LABEL: Record<string, string> = {
  pending: "대기",
  sent: "발송",
  delivered: "수신",
  failed: "실패",
};

function maskPhone(p: string) {
  // 가운데 자리 마스킹. PRD §7
  return p.replace(/(\d{2,3})[-\s]?(\d{3,4})[-\s]?(\d{4})/, "$1-****-$3");
}

export default async function HistoryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const messageId = Number(id);
  if (Number.isNaN(messageId)) notFound();

  const [msg] = await db
    .select({
      id: messages.id,
      type: messages.type,
      title: messages.title,
      body: messages.body,
      isAd: messages.isAd,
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
    .where(and(eq(messages.id, messageId), eq(messages.userId, user.id)))
    .limit(1);

  if (!msg) notFound();

  const rcpts = await db
    .select({
      id: messageRecipients.id,
      name: messageRecipients.name,
      phone: messageRecipients.phone,
      resolvedBody: messageRecipients.resolvedBody,
      status: messageRecipients.status,
    })
    .from(messageRecipients)
    .where(eq(messageRecipients.messageId, messageId));

  return (
    <div>
      <Link
        href="/history"
        className="mb-3 inline-flex items-center gap-1 text-sm text-[var(--muted-foreground)] hover:underline"
      >
        <ArrowLeft className="size-4" /> 발송 내역
      </Link>
      <PageHeader
        title="발송 상세"
        description={new Date(msg.createdAt).toLocaleString("ko-KR")}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">발송 정보</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="발신번호" value={msg.senderNumber ?? "-"} />
            <Row label="유형" value={msg.type} />
            <Row
              label="발송 구분"
              value={
                msg.solapiGroupId?.startsWith("mock_")
                  ? "테스트 (mock, 실발송 안 됨)"
                  : "실발송 (Solapi)"
              }
            />
            <Row label="광고성" value={msg.isAd ? "예" : "아니오"} />
            <Row label="수신자" value={`${msg.recipientCount}명`} />
            <Row label="성공" value={`${msg.successCount}`} />
            <Row label="실패" value={`${msg.failCount}`} />
            <Row label="차감 크레딧" value={`${msg.creditUsed}`} />
            <Row label="그룹ID" value={msg.solapiGroupId ?? "-"} />
            {msg.title && <Row label="제목" value={msg.title} />}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">메시지 본문</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border bg-[var(--muted,#f8fafc)] p-4 text-sm whitespace-pre-wrap">
              {msg.body}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">수신자별 상태</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-[var(--muted-foreground)]">
                  <th className="px-4 py-3 font-medium">이름</th>
                  <th className="px-4 py-3 font-medium">번호</th>
                  <th className="px-4 py-3 font-medium">상태</th>
                  <th className="px-4 py-3 font-medium">치환 본문</th>
                </tr>
              </thead>
              <tbody>
                {rcpts.map((r) => (
                  <tr key={r.id} className="border-b last:border-0 align-top">
                    <td className="px-4 py-3 whitespace-nowrap">
                      {r.name ?? "-"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {maskPhone(r.phone)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          r.status === "failed" ? "destructive" : "success"
                        }
                      >
                        {RCPT_STATUS_LABEL[r.status] ?? r.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <span className="block max-w-[40ch] truncate">
                        {r.resolvedBody}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[var(--muted-foreground,#64748b)]">{label}</span>
      <span className="text-right font-medium break-all">{value}</span>
    </div>
  );
}
