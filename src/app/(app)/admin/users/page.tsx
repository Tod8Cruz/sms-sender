import { eq } from "drizzle-orm";
import { db } from "@/db";
import { creditAccounts, users } from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreditControls } from "../credit-controls";
import { RoleControls } from "../role-controls";

export default async function AdminUsersPage() {
  // role 가드: 관리자만 접근 가능.
  const admin = await requireAdmin();

  // 사용자별 권한 + 크레딧 잔액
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

  return (
    <div>
      <PageHeader
        title="사용자 관리"
        description="사용자 권한을 변경하고 크레딧을 수동으로 조정합니다."
      />

      <section>
        <h2 className="mb-3 text-sm font-semibold">
          전체 사용자 ({userRows.length})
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
