import { PageHeader, ComingSoon } from "@/components/page-header";

export default function StudentsPage() {
  return (
    <div>
      <PageHeader
        title="학생 관리"
        description="외부 API로 불러온 학생 목록 (조회 위주)"
      />
      <ComingSoon milestone="M3 (발송)" />
    </div>
  );
}
