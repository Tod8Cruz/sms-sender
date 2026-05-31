import { requireAdmin } from "@/lib/dal";
import { PageHeader, ComingSoon } from "@/components/page-header";

export default async function AdminPage() {
  // role 가드: 관리자만 접근 가능. 비관리자는 /dashboard로 리다이렉트.
  await requireAdmin();

  return (
    <div>
      <PageHeader
        title="관리자"
        description="발신번호 신청 처리 / 사용자·크레딧 관리 / 발송 모니터링"
      />
      <ComingSoon milestone="M2 (발신번호 인증) 이후" />
    </div>
  );
}
