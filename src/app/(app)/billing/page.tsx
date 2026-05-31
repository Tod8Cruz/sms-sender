import { PageHeader, ComingSoon } from "@/components/page-header";

export default function BillingPage() {
  return (
    <div>
      <PageHeader
        title="결제 / 충전"
        description="크레딧 충전 (목업 결제)"
      />
      <ComingSoon milestone="M4 (크레딧/충전)" />
    </div>
  );
}
