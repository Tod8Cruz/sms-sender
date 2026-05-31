import { PageHeader, ComingSoon } from "@/components/page-header";

export default function SenderNumbersPage() {
  return (
    <div>
      <PageHeader
        title="발신번호 관리"
        description="발신번호 등록 / 서류 제출 / 인증 상태"
      />
      <ComingSoon milestone="M2 (발신번호 인증)" />
    </div>
  );
}
