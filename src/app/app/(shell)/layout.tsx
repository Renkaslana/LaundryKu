import Link from "next/link";
import { BottomNav, SideNav } from "@/components/app/nav";
import { SubscriptionBanner } from "@/components/app/subscription-banner";
import { UnsavedGuard } from "@/components/app/unsaved";
import { UserMenu } from "@/components/app/user-menu";
import { MotionProvider } from "@/components/ui/motion";
import { LogoMark } from "@/components/wordmark";
import { isReadOnlyStatus } from "@/lib/subscription";
import { currentSubscription } from "@/server/plan";
import { requireTenantPage } from "@/server/tenant";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { db, user } = await requireTenantPage("owner", "cashier");
  const [subscription, services] = await Promise.all([
    currentSubscription(db),
    db.service.count({ where: { isActive: true } }),
  ]);
  const isOwner = user.role === "owner";
  const role = isOwner ? "owner" : "cashier";
  return (
    <MotionProvider>
      <div className="app-theme md:grid md:min-h-dvh md:grid-cols-[5.25rem_1fr] lg:grid-cols-[14.5rem_1fr]">
        <a
          href="#isi"
          className="bg-card text-primary-strong shadow-pop fixed top-2 left-2 z-50 -translate-y-20 rounded-md px-4 py-3 text-sm font-semibold focus:translate-y-0"
        >
          Langsung ke isi
        </a>
        <aside className="bg-sidebar text-sidebar-foreground sticky top-0 hidden h-dvh flex-col md:flex">
          <Link
            href="/app"
            aria-label="LaundryKu, ke Beranda"
            className="flex h-16 shrink-0 items-center justify-center gap-2 text-lg font-bold tracking-tight text-white outline-none focus-visible:ring-[3px] focus-visible:ring-white/70 focus-visible:ring-inset lg:justify-start lg:px-6"
          >
            <LogoMark className="h-6 w-7" />
            <span className="max-lg:hidden">LaundryKu</span>
          </Link>
          <div className="min-h-0 flex-1 [scrollbar-width:thin] overflow-y-auto px-1.5 py-1 lg:px-3">
            <SideNav role={role} />
          </div>
          <div className="shrink-0 p-1.5 lg:p-3">
            <UserMenu
              name={user.name}
              role={isOwner ? "Pemilik" : "Kasir"}
              variant="sidebar"
            />
          </div>
        </aside>
        {/* Kolom flex supaya PageHeader bisa naik ke atas pita langganan. */}
        <main
          id="isi"
          tabIndex={-1}
          className="mx-auto flex min-h-dvh w-full max-w-7xl min-w-0 flex-col px-4 pb-28 outline-none md:px-6 md:pt-7 md:pb-12 lg:px-8"
        >
          <SubscriptionBanner subscription={subscription} isOwner={isOwner} />
          {children}
        </main>
        <BottomNav
          role={role}
          canCreate={services > 0 && !isReadOnlyStatus(subscription?.status)}
        />
        <UnsavedGuard />
      </div>
    </MotionProvider>
  );
}
