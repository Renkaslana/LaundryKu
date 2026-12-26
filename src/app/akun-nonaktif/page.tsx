import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/app/user-menu";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { getSession } from "@/server/auth";
import { supportUrl } from "@/server/billing";
import { tenantDb } from "@/server/db";

export const metadata: Metadata = { title: "Akun dinonaktifkan" };

export default async function SuspendedPage() {
  const user = await getSession();
  if (!user) redirect("/masuk");
  // Syaratnya harus sama dengan requireTenantRead(), supaya tidak saling mengalihkan.
  const { laundry } = user;
  if (!laundry || (laundry.status === "active" && !laundry.deletedAt)) {
    redirect("/app");
  }
  const support = supportUrl();
  // Alasannya untuk pemilik saja; laundryId dari sesi.
  const suspension =
    user.role === "owner" && user.laundryId
      ? await tenantDb(user.laundryId).activityLog.findFirst({
          where: { action: "admin.laundry_suspended" },
          orderBy: { id: "desc" },
          select: { changes: true },
        })
      : null;
  const { note } = (suspension?.changes ?? {}) as { note?: string };
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-10">
      <Wordmark />
      <h1 className="text-2xl font-bold tracking-tight">
        Akun laundry ini dinonaktifkan
      </h1>
      <p className="text-muted-foreground">
        Data Anda masih tersimpan. Hubungi admin LaundryKu untuk mengaktifkannya
        lagi.
      </p>
      {note && (
        <p className="bg-secondary rounded-lg p-4 break-words">
          <span className="font-semibold">Alasan:</span> {note}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {support && (
          <Button asChild>
            <a href={support} target="_blank" rel="noreferrer">
              Chat admin
            </a>
          </Button>
        )}
        <SignOutButton />
      </div>
    </main>
  );
}
