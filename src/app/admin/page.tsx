import { Clock, ReceiptText, ShieldAlert, Smartphone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ENDING_COLUMNS } from "@/components/admin/laundry-columns";
import { Panel, type Task, TaskList } from "@/components/app/home-panel";
import { PageHeader } from "@/components/app/page-header";
import { UserMenu } from "@/components/app/user-menu";
import { Button } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatStrip } from "@/components/ui/stat-strip";
import { formatLongDate, formatRupiah } from "@/lib/format";
import { laundriesHref } from "@/lib/laundry-list";
import { adminSummary, requireAdminPage } from "@/server/admin";

export const metadata: Metadata = { title: "Ringkasan" };

export default async function AdminPage() {
  const { db, user } = await requireAdminPage();
  const now = new Date();
  const [summary, { twoFactorEnabled }] = await Promise.all([
    adminSummary(db, now),
    db.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { twoFactorEnabled: true },
    }),
  ]);
  const { counts } = summary;

  const tasks: Task[] = [];
  if (summary.pendingPayments > 0) {
    tasks.push({
      icon: ReceiptText,
      ink: "text-primary-strong",
      title: `${summary.pendingPayments} bukti bayar menunggu diperiksa`,
      text: "Cocokkan dengan uang yang masuk di rekening.",
      action: {
        href: "/admin/subscription-payments",
        label: "Periksa",
        name: "Periksa bukti bayar",
      },
    });
  }
  if (summary.disconnected > 0) {
    tasks.push({
      icon: Smartphone,
      ink: "text-destructive",
      title: `WhatsApp ${summary.disconnected} laundry terputus`,
      text: "Pesan otomatis mereka tidak terkirim sampai dihubungkan lagi.",
      action: {
        href: laundriesHref({ view: "attention" }),
        label: "Lihat",
        name: "Lihat laundry yang WhatsApp-nya terputus",
      },
    });
  }
  if (counts.unverified > 0) {
    tasks.push({
      icon: Clock,
      ink: "text-muted-foreground",
      title: `${counts.unverified} pendaftar belum verifikasi email`,
      text: "Belum bisa masuk dan tidak dihitung sebagai masa coba.",
      action: {
        href: laundriesHref({ view: "unverified" }),
        label: "Lihat",
        name: "Lihat pendaftar yang belum verifikasi",
      },
    });
  }
  if (!twoFactorEnabled) {
    tasks.push({
      icon: ShieldAlert,
      ink: "text-payment-partial",
      title: "Akun admin Anda hanya dijaga password",
      text: "Pasang verifikasi dua langkah supaya tidak bisa dibuka orang lain.",
      action: {
        href: "/admin/security",
        label: "Pasang",
        name: "Pasang verifikasi dua langkah",
      },
    });
  }

  return (
    <>
      <PageHeader
        title="Ringkasan"
        description={formatLongDate(now)}
        action={
          <UserMenu
            name={user.name}
            role="Admin LaundryKu"
            variant="avatar"
            securityHref="/admin/security"
            className="md:hidden"
          />
        }
      />
      <div className="space-y-3 md:space-y-4">
        <Panel title="Perlu ditangani">
          {tasks.length > 0 ? (
            <TaskList tasks={tasks} compact />
          ) : (
            <p className="text-muted-foreground px-4 py-4 lg:px-5">
              Tidak ada yang menunggu.
            </p>
          )}
        </Panel>
        <StatStrip
          label="Langganan"
          items={[
            {
              label: "Uang masuk bulan ini",
              value: formatRupiah(summary.received),
              note: `${summary.receivedCount} pembayaran diterima`,
              href: "/admin/subscription-payments?status=approved",
              hero: true,
            },
            {
              label: "Berlangganan",
              value: counts.active,
              note: `${summary.paying} membayar, ${formatRupiah(summary.mrr)} per bulan`,
              href: laundriesHref({ view: "active" }),
            },
            {
              label: "Masa coba",
              value: counts.trial,
              note: `${summary.newThisMonth} daftar bulan ini`,
              href: laundriesHref({ view: "trial" }),
            },
            {
              label: "Habis",
              value: counts.expired,
              href: laundriesHref({ view: "expired" }),
            },
            {
              label: "Berhenti bulan ini",
              value: summary.lapsed,
              note:
                summary.payingAtStart > 0 &&
                `dari ${summary.payingAtStart} pelanggan awal bulan`,
            },
          ]}
        />
        <section aria-labelledby="ending" className="pt-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
            <h2 id="ending" className="font-bold">
              Berakhir dalam 7 hari
            </h2>
            {summary.endingSoon.length > 0 && (
              <Button asChild variant="ghost">
                <Link href={laundriesHref({ view: "attention", sort: "ends" })}>
                  Lihat semua
                </Link>
              </Button>
            )}
          </div>
          <DataList
            label="Laundry yang akan berakhir"
            columns={ENDING_COLUMNS}
            rows={summary.endingSoon}
            rowKey={(l) => String(l.id)}
            hrefFor={(l) => `/admin/laundries/${l.id}`}
            empty={
              <EmptyState framed={false} title="Belum ada yang akan berakhir">
                Laundry yang perlu dihubungi sebelum masa aktifnya habis muncul
                di sini.
              </EmptyState>
            }
          />
        </section>
      </div>
    </>
  );
}
