import { requireUser } from "@/lib/dal";
import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { PasswordForm } from "./password-form";

export default async function AccountPage() {
  // 로그인 필수.
  await requireUser();

  return (
    <div>
      <PageHeader title="계정 설정" description="비밀번호를 변경합니다." />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">비밀번호 변경</CardTitle>
          <CardDescription>
            보안을 위해 현재 비밀번호를 확인한 뒤 새 비밀번호로 변경합니다.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PasswordForm />
        </CardContent>
      </Card>
    </div>
  );
}
