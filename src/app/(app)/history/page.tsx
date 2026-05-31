import { PageHeader, ComingSoon } from "@/components/page-header";

export default function HistoryPage() {
  return (
    <div>
      <PageHeader title="발송 내역" description="과거 발송 기록 조회" />
      <ComingSoon milestone="M3 (발송)" />
    </div>
  );
}
