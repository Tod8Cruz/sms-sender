import { PageHeader, ComingSoon } from "@/components/page-header";

export default function SendPage() {
  return (
    <div>
      <PageHeader
        title="메세지 보내기"
        description="수신자 선택 → 메시지 작성 → 발송"
      />
      <ComingSoon milestone="M3 (발송)" />
    </div>
  );
}
