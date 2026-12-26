import Link from "next/link";
import { SubscriptionBanner } from "@/components/app/subscription-banner";
import { Nav } from "@/components/app/nav";
import { UserMenu } from "@/components/app/user-menu";
import { MotionProvider } from "@/components/ui/motion";
import { Wordmark } from "@/components/wordmark";
import { currentSubscription } from "@/server/plan";
import { requireTenantPage } from "@/server/tenant";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { db, user } = await requireTenantPage("owner", "cashier");
  const subscription = await currentSubscription(db);
  const isOwner = user.role === "owner";
  return (
    <MotionProvider>
      <div className="md:grid md:min-h-dvh md:grid-cols-[15rem_1fr]">
        <aside className="bg-sidebar to-sidebar hidden bg-linear-to-b from-[var(--band)] to-60% p-4 md:block">
          <div className="sticky top-4 space-y-6">
            <Link href="/app" className="flex h-11 items-center px-3">
              <Wordmark inverted />
            </Link>
            <Nav variant="sidebar" isOwner={isOwner} />
          </div>
        </aside>
        <div className="isolate min-w-0 overflow-x-clip">
          <header className="band bg-band text-band-foreground flex h-16 items-center justify-between px-4 md:justify-end md:px-8">
            <Link href="/app" className="md:hidden">
              <Wordmark inverted />
            </Link>
            <UserMenu name={user.name} role={isOwner ? "Pemilik" : "Kasir"} />
          </header>
          <main className="mx-auto max-w-5xl px-4 pt-2 pb-28 md:px-8 md:pb-12">
            <SubscriptionBanner subscription={subscription} isOwner={isOwner} />
            {children}
          </main>
        </div>
        <Nav variant="bottom" isOwner={isOwner} />
      </div>
    </MotionProvider>
  );
}
