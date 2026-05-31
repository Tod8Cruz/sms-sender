import { logoutAction } from "@/app/(auth)/actions";
import { Badge } from "@/components/ui/badge";
import { UserMenu } from "@/components/user-menu";
import type { CurrentUser } from "@/lib/dal";

export function AppHeader({ user }: { user: CurrentUser }) {
  return (
    <header className="flex h-16 items-center justify-between border-b border-[var(--border)] bg-[var(--background)] px-6">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-[var(--muted-foreground)]">
          {user.name} 선생님
        </span>
        {user.role === "admin" && <Badge variant="secondary">관리자</Badge>}
      </div>
      <UserMenu name={user.name} email={user.email} logout={logoutAction} />
    </header>
  );
}
