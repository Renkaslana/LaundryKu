import type { Metadata } from "next";
import Link from "next/link";
import { AdminBottomNav, AdminSideNav } from "@/components/admin/nav";
import { UnsavedGuard } from "@/components/app/unsaved";
import { UserMenu } from "@/components/app/user-menu";
import { LogoMark } from "@/components/wordmark";
import { requireAdminPage } from "@/server/admin";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Admin LaundryKu" },
};

/** Kerangkanya sama dengan layar pemilik; penanda "Admin" supaya keduanya tidak tertukar. */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { db, user } = await requireAdminPage();
  const pending = await db.subscriptionPayment.count({
    where: { status: "pending" },
  });
  return (
    <div className="app-theme md:grid md:min-h-dvh md:grid-cols-[5.25rem_1fr] lg:grid-cols-[14.5rem_1fr]">
      <a
        href="#isi"
        className="bg-card text-primary-strong shadow-pop fixed top-2 left-2 z-50 -translate-y-20 rounded-md px-4 py-3 text-sm font-semibold focus:translate-y-0"
      >
        Langsung ke isi
      </a>
      <aside className="bg-sidebar text-sidebar-foreground sticky top-0 hidden h-dvh flex-col md:flex">
        <Link
          href="/admin"
          aria-label="Admin LaundryKu, ke Ringkasan"
          className="flex h-16 shrink-0 items-center justify-center gap-2 text-lg font-bold tracking-tight text-white outline-none focus-visible:ring-[3px] focus-visible:ring-white/70 focus-visible:ring-inset max-lg:flex-col max-lg:gap-1 lg:justify-start lg:px-6"
        >
          <LogoMark className="h-6 w-7" />
          <span className="max-lg:hidden">LaundryKu</span>
          <span className="rounded-tag bg-white/15 px-1.5 py-0.5 text-xs font-semibold tracking-normal">
            Admin
          </span>
        </Link>
        <div className="min-h-0 flex-1 overflow-y-auto px-1.5 py-1 lg:px-3">
          <AdminSideNav pending={pending} />
        </div>
        <div className="shrink-0 p-1.5 lg:p-3">
          <UserMenu
            name={user.name}
            role="Admin LaundryKu"
            variant="sidebar"
            securityHref="/admin/security"
          />
        </div>
      </aside>
      <main
        id="isi"
        tabIndex={-1}
        className="mx-auto flex min-h-dvh w-full max-w-7xl min-w-0 flex-col px-4 pb-28 outline-none md:px-6 md:pt-7 md:pb-12 lg:px-8"
      >
        {children}
      </main>
      <AdminBottomNav pending={pending} />
      <UnsavedGuard />
    </div>
  );
}
