import Link from "next/link";
import type { SubscriptionStatus } from "@/generated/prisma/enums";
import { formatDate } from "@/lib/format";
import { SubscriptionBadge } from "./subscription-badge";

export function LaundryRow({
  laundry: { id, name, status, subscription },
  note,
}: {
  laundry: {
    id: bigint;
    name: string;
    status: "active" | "suspended";
    subscription:
      | { status: SubscriptionStatus; endsAt: Date; plan: { name: string } }
      | undefined;
  };
  note?: string;
}) {
  return (
    <li>
      <Link
        href={`/admin/laundries/${id}`}
        className="hover:bg-secondary focus-visible:ring-ring/50 block space-y-1 p-4 tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
      >
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0 font-medium break-words">{name}</span>
          <SubscriptionBadge
            status={subscription?.status}
            suspended={status === "suspended"}
          />
        </span>
        <span className="text-muted-foreground flex flex-wrap justify-between gap-x-3 text-sm">
          <span>
            {subscription &&
              `${subscription.status === "trial" ? "Masa coba" : subscription.plan.name}, sampai ${formatDate(subscription.endsAt)}`}
          </span>
          {note && <span>{note}</span>}
        </span>
      </Link>
    </li>
  );
}
