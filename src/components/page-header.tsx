export function PageHeader({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {description && (
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          {description}
        </p>
      )}
    </div>
  );
}

export function ComingSoon({ milestone }: { milestone: string }) {
  return (
    <div className="flex min-h-60 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--card)] text-center">
      <p className="text-sm font-medium text-[var(--muted-foreground)]">
        이 화면은 {milestone}에서 구현됩니다.
      </p>
      <p className="mt-1 text-xs text-[var(--muted-foreground)]">
        현재는 M1(골격) 단계로 라우트만 준비되어 있습니다.
      </p>
    </div>
  );
}
