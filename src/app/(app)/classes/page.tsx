import { PageHeader, ComingSoon } from "@/components/page-header";

export default function ClassesPage() {
  return (
    <div>
      <PageHeader
        title="반 / 출결 / 상담"
        description="외부 API로 불러온 반 목록 (수신자 그룹 소스)"
      />
      <ComingSoon milestone="M3 (발송)" />
    </div>
  );
}
