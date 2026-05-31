import { MessageSquareText } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--muted)] px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)]">
            <MessageSquareText className="size-6" />
          </div>
          <h1 className="text-lg font-semibold">선생님 문자 발송</h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            학원·교습소를 위한 문자 발송 서비스
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}
