import { FileText } from "lucide-react";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { senderNumbers, senderDocuments } from "@/db/schema";
import { requireUser } from "@/lib/dal";
import {
  SENDER_STATUS_LABEL,
  SENDER_STATUS_BADGE,
  type SenderStatus,
} from "@/lib/sender";
import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RegisterForm, ResubmitForm } from "./sender-client";

function formatPhone(num: string): string {
  if (num.length === 11) return num.replace(/(\d{3})(\d{4})(\d{4})/, "$1-$2-$3");
  if (num.length === 10) return num.replace(/(\d{2,3})(\d{3,4})(\d{4})/, "$1-$2-$3");
  return num;
}

function formatDate(d: Date): string {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

export default async function SenderNumbersPage() {
  const user = await requireUser();

  const senders = await db
    .select()
    .from(senderNumbers)
    .where(eq(senderNumbers.userId, user.id))
    .orderBy(desc(senderNumbers.createdAt));

  const ids = senders.map((s) => s.id);
  const docs = ids.length
    ? await db
        .select()
        .from(senderDocuments)
        .where(inArray(senderDocuments.senderNumberId, ids))
    : [];

  const docsBySender = new Map<number, typeof docs>();
  for (const d of docs) {
    const list = docsBySender.get(d.senderNumberId) ?? [];
    list.push(d);
    docsBySender.set(d.senderNumberId, list);
  }

  return (
    <div>
      <PageHeader
        title="발신번호 관리"
        description="발신번호 등록 / 서류 제출 / 인증 상태"
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        {/* 등록 폼 */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">발신번호 등록 신청</CardTitle>
            <CardDescription>
              제출하신 서류로 관리자가 Solapi에 발신번호 등록을 신청합니다. 승인이
              완료되면 해당 번호로 문자를 발송할 수 있습니다.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RegisterForm />
          </CardContent>
        </Card>

        {/* 등록 목록 */}
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-[var(--muted-foreground)]">
            등록한 발신번호 ({senders.length})
          </h2>

          {senders.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-[var(--muted-foreground)]">
                아직 등록한 발신번호가 없습니다. 왼쪽에서 등록을 신청하세요.
              </CardContent>
            </Card>
          ) : (
            senders.map((sn) => {
              const status = sn.status as SenderStatus;
              const senderDocs = docsBySender.get(sn.id) ?? [];
              return (
                <Card key={sn.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base">
                        {formatPhone(sn.number)}
                      </CardTitle>
                      <Badge variant={SENDER_STATUS_BADGE[status]}>
                        {SENDER_STATUS_LABEL[status]}
                      </Badge>
                    </div>
                    <CardDescription>
                      신청일 {formatDate(sn.createdAt)}
                      {sn.approvedAt ? ` · 승인일 ${formatDate(sn.approvedAt)}` : ""}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {/* 제출 서류 */}
                    {senderDocs.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {senderDocs.map((d) => (
                          <a
                            key={d.id}
                            href={`/api/files/${d.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-2.5 py-1 text-xs hover:bg-[var(--accent)]"
                          >
                            <FileText className="size-3.5" />
                            {d.kind}
                          </a>
                        ))}
                      </div>
                    )}

                    {/* 반려 사유 + 재제출 */}
                    {status === "rejected" && (
                      <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                        <p className="text-sm font-medium text-red-800">반려됨</p>
                        <p className="mt-1 text-sm text-red-700">
                          사유: {sn.rejectReason || "사유 미기재"}
                        </p>
                        <ResubmitForm senderNumberId={sn.id} />
                      </div>
                    )}

                    {status === "approved" && (
                      <p className="text-sm text-emerald-600">
                        ✅ 이 번호로 문자를 발송할 수 있습니다.
                      </p>
                    )}
                    {(status === "submitted" || status === "solapi_pending") && (
                      <p className="text-sm text-[var(--muted-foreground)]">
                        관리자 심사가 진행 중입니다.
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
