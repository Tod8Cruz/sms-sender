import { FileText } from "lucide-react";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  senderNumbers,
  senderDocuments,
  senderStatusLogs,
  creditAccounts,
  users,
} from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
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
import { SenderStatusControls } from "./sender-controls";
import { CreditControls } from "./credit-controls";
import { RoleControls } from "./role-controls";

function formatPhone(num: string): string {
  if (num.length === 11) return num.replace(/(\d{3})(\d{4})(\d{4})/, "$1-$2-$3");
  if (num.length === 10) return num.replace(/(\d{2,3})(\d{3,4})(\d{4})/, "$1-$2-$3");
  return num;
}

function formatDate(d: Date): string {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}

const PENDING_STATUSES: SenderStatus[] = ["submitted", "solapi_pending"];

export default async function AdminPage() {
  // role 가드: 관리자만 접근 가능.
  const admin = await requireAdmin();

  const senders = await db
    .select({
      id: senderNumbers.id,
      number: senderNumbers.number,
      status: senderNumbers.status,
      rejectReason: senderNumbers.rejectReason,
      adminMemo: senderNumbers.adminMemo,
      createdAt: senderNumbers.createdAt,
      approvedAt: senderNumbers.approvedAt,
      userName: users.name,
      userEmail: users.email,
    })
    .from(senderNumbers)
    .innerJoin(users, eq(senderNumbers.userId, users.id))
    .orderBy(desc(senderNumbers.createdAt));

  const ids = senders.map((s) => s.id);
  const docs = ids.length
    ? await db
        .select()
        .from(senderDocuments)
        .where(inArray(senderDocuments.senderNumberId, ids))
    : [];
  const logs = ids.length
    ? await db
        .select()
        .from(senderStatusLogs)
        .where(inArray(senderStatusLogs.senderNumberId, ids))
        .orderBy(desc(senderStatusLogs.createdAt))
    : [];

  const docsBySender = new Map<number, typeof docs>();
  for (const d of docs) {
    const list = docsBySender.get(d.senderNumberId) ?? [];
    list.push(d);
    docsBySender.set(d.senderNumberId, list);
  }
  const logsBySender = new Map<number, typeof logs>();
  for (const l of logs) {
    const list = logsBySender.get(l.senderNumberId) ?? [];
    list.push(l);
    logsBySender.set(l.senderNumberId, list);
  }

  // 사용자별 크레딧 잔액 (M4-6)
  const userRows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      balance: creditAccounts.balance,
    })
    .from(users)
    .leftJoin(creditAccounts, eq(creditAccounts.userId, users.id))
    .orderBy(users.id);

  const pending = senders.filter((s) =>
    PENDING_STATUSES.includes(s.status as SenderStatus)
  );
  const done = senders.filter(
    (s) => !PENDING_STATUSES.includes(s.status as SenderStatus)
  );

  const renderCard = (sn: (typeof senders)[number]) => {
    const status = sn.status as SenderStatus;
    const senderDocs = docsBySender.get(sn.id) ?? [];
    const senderLogs = logsBySender.get(sn.id) ?? [];
    return (
      <Card key={sn.id}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">{formatPhone(sn.number)}</CardTitle>
            <Badge variant={SENDER_STATUS_BADGE[status]}>
              {SENDER_STATUS_LABEL[status]}
            </Badge>
          </div>
          <CardDescription>
            {sn.userName} ({sn.userEmail}) · 신청 {formatDate(sn.createdAt)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 제출 서류 */}
          <div>
            <p className="mb-1.5 text-xs font-medium text-[var(--muted-foreground)]">
              제출 서류
            </p>
            {senderDocs.length === 0 ? (
              <p className="text-xs text-[var(--muted-foreground)]">없음</p>
            ) : (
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
          </div>

          {sn.rejectReason && (
            <p className="text-xs text-red-600">반려 사유: {sn.rejectReason}</p>
          )}
          {sn.adminMemo && (
            <p className="text-xs text-[var(--muted-foreground)]">
              메모: {sn.adminMemo}
            </p>
          )}

          {/* 상태 변경 */}
          <div className="rounded-lg border border-[var(--border)] bg-[var(--muted)] p-3">
            <SenderStatusControls senderNumberId={sn.id} current={status} />
          </div>

          {/* 처리 이력 */}
          {senderLogs.length > 0 && (
            <details className="text-xs">
              <summary className="cursor-pointer text-[var(--muted-foreground)]">
                처리 이력 ({senderLogs.length})
              </summary>
              <ul className="mt-2 space-y-1">
                {senderLogs.map((l) => (
                  <li key={l.id} className="text-[var(--muted-foreground)]">
                    {formatDate(l.createdAt)} ·{" "}
                    {l.fromStatus
                      ? SENDER_STATUS_LABEL[l.fromStatus as SenderStatus]
                      : "신규"}{" "}
                    → {SENDER_STATUS_LABEL[l.toStatus as SenderStatus]}
                    {l.memo ? ` (${l.memo})` : ""}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div>
      <PageHeader
        title="관리자 — 발신번호 신청 처리"
        description="제출 서류 확인 후 Solapi 콘솔에서 직접 등록하고, 결과에 따라 상태를 변경하세요."
      />

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold">
          처리 대기 ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-[var(--muted-foreground)]">
              처리 대기 중인 신청이 없습니다.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">{pending.map(renderCard)}</div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-[var(--muted-foreground)]">
          처리 완료 ({done.length})
        </h2>
        {done.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-[var(--muted-foreground)]">
              아직 없습니다.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">{done.map(renderCard)}</div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-sm font-semibold">
          사용자 크레딧 관리 ({userRows.length})
        </h2>
        <Card>
          <CardContent className="divide-y divide-[var(--border)] p-0">
            {userRows.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{u.name}</span>
                    {u.role === "admin" && (
                      <Badge variant="secondary">관리자</Badge>
                    )}
                  </div>
                  <div className="text-[var(--muted-foreground)]">
                    {u.email} · 잔액 {(u.balance ?? 0).toLocaleString()}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <RoleControls
                    userId={u.id}
                    role={u.role}
                    isSelf={u.id === admin.id}
                  />
                  <CreditControls userId={u.id} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
