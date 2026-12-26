import Link from "next/link";
import { AdminNav } from "@/components/admin/nav";
import { UserMenu } from "@/components/app/user-menu";
import { Wordmark } from "@/components/wordmark";
import { requireAdminPage } from "@/server/admin";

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
    <div className="isolate min-h-dvh overflow-x-clip">
      <header className="band bg-band text-band-foreground">
        <div className="mx-auto max-w-5xl">
          <div className="flex h-16 items-center justify-between px-4 md:px-8">
            <Link href="/admin" className="flex h-11 items-center">
              <Wordmark inverted />
            </Link>
            <UserMenu name={user.name} role="Admin LaundryKu" />
          </div>
          <AdminNav pending={pending} />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 md:px-8">{children}</main>
    </div>
  );
}
