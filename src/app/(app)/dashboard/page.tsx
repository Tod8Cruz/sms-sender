import Link from "next/link";
import { eq, desc } from "drizzle-orm";
import {
  PhoneCall,
  Coins,
  Send,
  Users,
  ArrowRight,
} from "lucide-react";
import { db } from "@/db";
import { senderNumbers } from "@/db/schema";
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
import { Button } from "@/components/ui/button";

const SENDER_STATUS_LABEL: Record<string, string> = {
  unregistered: "미등록",
  submitted: "신청중",
  solapi_pending: "Solapi 심사중",
  approved: "승인완료",
  rejected: "반려",
};

export default async function DashboardPage() {
  const user = await requireUser();
  const balance = await getCreditBalance(user.id);

  const [latestSender] = await db
    .select({ status: senderNumbers.status })
    .from(senderNumbers)
    .where(eq(senderNumbers.userId, user.id))
    .orderBy(desc(senderNumbers.createdAt))
    .limit(1);

  const senderStatus = latestSender?.status ?? "unregistered";
  const isApproved = senderStatus === "approved";

  return (
    <div>
      <PageHeader
        title="대시보드"
        description={`${user.name} 선생님, 환영합니다.`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* 발신번호 인증 상태 */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-[var(--muted-foreground)]">
                발신번호 인증
              </CardTitle>
              <PhoneCall className="size-4 text-[var(--muted-foreground)]" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Badge variant={isApproved ? "success" : "warning"}>
                {SENDER_STATUS_LABEL[senderStatus]}
              </Badge>
            </div>
            {!isApproved && (
              <Link
                href="/sender-numbers"
                className="mt-3 inline-flex items-center gap-1 text-xs text-[var(--primary)] hover:underline"
              >
                발신번호 등록하기 <ArrowRight className="size-3" />
              </Link>
            )}
          </CardContent>
        </Card>

        {/* 잔여 크레딧 */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-[var(--muted-foreground)]">
                잔여 크레딧
              </CardTitle>
              <Coins className="size-4 text-[var(--muted-foreground)]" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {balance.toLocaleString()}
            </div>
            <Link
              href="/billing"
              className="mt-3 inline-flex items-center gap-1 text-xs text-[var(--primary)] hover:underline"
            >
              충전하기 <ArrowRight className="size-3" />
            </Link>
          </CardContent>
        </Card>

        {/* 최근 발송 (더미) */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-[var(--muted-foreground)]">
                최근 발송 (7일)
              </CardTitle>
              <Send className="size-4 text-[var(--muted-foreground)]" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0건</div>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              성공률 — (M3에서 연동)
            </p>
          </CardContent>
        </Card>

        {/* 학생/반 수 (더미) */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-[var(--muted-foreground)]">
                학생 / 반
              </CardTitle>
              <Users className="size-4 text-[var(--muted-foreground)]" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">— / —</div>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              외부 API 연동 (M3)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 인증 유도 배너 */}
      {!isApproved && (
        <Card className="mt-6 border-amber-200 bg-amber-50">
          <CardHeader>
            <CardTitle className="text-base text-amber-900">
              발신번호 인증이 필요합니다
            </CardTitle>
            <CardDescription className="text-amber-800">
              문자를 발송하려면 발신번호를 등록하고 승인을 받아야 합니다.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="default">
              <Link href="/sender-numbers">발신번호 등록하기</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
