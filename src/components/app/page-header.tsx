import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight break-words">
          {title}
        </h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="bg-card flex flex-col items-center gap-1 rounded-xl border px-6 py-12 text-center">
      <p className="font-semibold">{title}</p>
      <p className="text-muted-foreground max-w-sm text-sm">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
