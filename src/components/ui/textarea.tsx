import * as React from "react";
import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-24 w-full rounded-md border border-[var(--border,#e5e7eb)] bg-transparent px-3 py-2 text-sm shadow-sm outline-none transition placeholder:text-[var(--muted-foreground,#9ca3af)] focus-visible:ring-2 focus-visible:ring-[var(--ring,#94a3b8)] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

export { Textarea };
