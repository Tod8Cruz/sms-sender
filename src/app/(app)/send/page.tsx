import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { senderNumbers } from "@/db/schema";
import { requireUser, getCreditBalance } from "@/lib/dal";
import { studentProvider, type ApiClass } from "@/lib/students";
import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SendClient } from "./send-client";

export default async function SendPage() {
  const user = await requireUser();

  // 발송 게이트: 승인완료된 발신번호가 하나도 없으면 발송을 막는다. PRD §3.1, §4.5
  const senders = await db
    .select({ id: senderNumbers.id, number: senderNumbers.number })
    .from(senderNumbers)
    .where(
      and(eq(senderNumbers.userId, user.id), eq(senderNumbers.status, "approved"))
    );

  if (senders.length === 0) {
    return (
      <div>
        <PageHeader
          title="메세지 보내기"
          description="수신자 선택 → 메시지 작성 → 발송"
        />
        <Card className="border-amber-200 bg-amber-50">
          <CardHeader>
            <CardTitle className="text-base text-amber-900">
              발신번호 인증이 필요합니다
            </CardTitle>
            <CardDescription className="text-amber-800">
              승인완료된 발신번호가 없어 문자를 발송할 수 없습니다. 발신번호를
              등록하고 관리자 승인을 받아 주세요.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/sender-numbers">발신번호 등록하기</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const balance = await getCreditBalance(user.id);

  let classes: ApiClass[] = [];
  let apiError: string | null = null;
  try {
    classes = await studentProvider.listClasses();
  } catch (err) {
    apiError =
      err instanceof Error ? err.message : "반/학생 데이터를 불러오지 못했습니다.";
  }

  return (
    <div>
      <PageHeader
        title="메세지 보내기"
        description="수신자 선택 → 메시지 작성 → 발송"
      />
      <SendClient
        senders={senders}
        classes={classes}
        balance={balance}
        apiError={apiError}
      />
    </div>
  );
}
