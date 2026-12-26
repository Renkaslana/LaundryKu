import { Pencil, Plus, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { PageTitle } from "@/components/app/page-header";
import { PaymentText } from "@/components/app/payment-text";
import { Section } from "@/components/app/section";
import { StatusBadge } from "@/components/app/status-badge";
import { DialogDemo, FormDemo } from "@/components/style-guide/demos";
import { OrderListDemo } from "@/components/style-guide/order-list";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { DataListSkeleton } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { StatStrip } from "@/components/ui/stat-strip";
import { TabNav } from "@/components/ui/tab-nav";
import { Wordmark } from "@/components/wordmark";
import { getDashboard } from "@/data/dashboard";
import { getOrders } from "@/data/orders";
import { formatRupiah } from "@/lib/format";
import { STATUS_FLOW, STATUS_LABELS } from "@/lib/order-status";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Style guide",
  robots: { index: false },
};

const PALETTE = [
  ["Utama", "#2563EB", "bg-primary", "Tombol, pilihan aktif"],
  ["Utama tua", "#1D4ED8", "bg-primary-strong", "Tautan, saat disorot"],
  ["Terpilih", "#EAF1FF", "bg-selected", "Baris atau pilihan aktif"],
  ["Menu samping", "#14264F", "bg-sidebar", "Hanya menu samping"],
  ["Latar", "#F4F7FB", "bg-background", "Latar halaman"],
  ["Kartu", "#FFFFFF", "bg-card", "Tabel, kartu, dialog"],
  ["Garis", "#DCE4EF", "bg-border", "Pemisah dan tepi kartu"],
  ["Tepi isian", "#7F8EA3", "bg-input", "Kolom isian"],
  ["Teks", "#0F172A", "bg-foreground", "Teks utama"],
  ["Teks pendukung", "#526077", "bg-muted-foreground", "Keterangan"],
  ["Peringatan", "#92400E", "bg-payment-partial", "Belum bayar"],
  ["Bahaya", "#B91C1C", "bg-destructive", "Batal, gagal, terlambat"],
] as const;

const NAV = [
  ["warna", "Warna"],
  ["huruf", "Huruf"],
  ["tombol", "Tombol"],
  ["status", "Status"],
  ["ringkasan", "Ringkasan"],
  ["isian", "Isian"],
  ["daftar", "Daftar"],
  ["dialog", "Dialog"],
  ["keadaan", "Keadaan"],
] as const;

const PAGE_SIZE = 6;

export default async function StyleGuidePage({
  searchParams,
}: PageProps<"/style-guide">) {
  await connection(); // data mock dihitung dari hari ini, jangan dibekukan saat build
  const [params, orders, dashboard] = await Promise.all([
    searchParams,
    getOrders(),
    getDashboard(),
  ]);
  const stage = STATUS_FLOW.find((status) => status === params.tahap);
  const matching = orders.filter((o) => !stage || o.status === stage);
  const pageCount = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  const page = Math.min(
    pageCount,
    Math.max(1, Math.trunc(Number(params.hal)) || 1),
  );
  const listHref = (to: number) => `?tahap=${stage ?? "semua"}&hal=${to}`;

  return (
    <div className="app-theme lg:grid lg:grid-cols-[14.5rem_1fr]">
      <aside className="bg-sidebar text-sidebar-foreground sticky top-0 z-40 lg:h-dvh lg:p-4">
        <div className="flex h-14 items-center px-4 lg:mb-2 lg:px-2">
          <Wordmark inverted />
        </div>
        <nav
          aria-label="Bagian"
          className="flex [scrollbar-width:none] gap-1 overflow-x-auto px-2 pb-2 lg:flex-col lg:px-0"
        >
          {NAV.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="flex h-11 shrink-0 items-center rounded-md px-3 text-sm font-semibold transition-colors duration-100 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-[3px] focus-visible:ring-white/70 focus-visible:ring-inset"
            >
              {label}
            </a>
          ))}
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-[80rem] min-w-0 space-y-6 px-4 pt-6 pb-16 lg:px-8">
        <PageTitle
          title="Style guide"
          description="Acuan warna dan komponen aplikasi pemilik dan kasir. Isinya data contoh."
        />

        <Block id="warna" title="Warna">
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {PALETTE.map(([name, hex, color, use]) => (
              <li key={name} className="flex items-center gap-3">
                <span
                  className={cn("size-12 shrink-0 rounded-md border", color)}
                />
                <span className="min-w-0 text-sm">
                  <span className="block font-semibold">{name}</span>
                  <span className="text-muted-foreground block">{use}</span>
                  <span className="text-muted-foreground block tabular-nums">
                    {hex}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Block>

        <Block id="huruf" title="Huruf">
          <div className="space-y-3">
            <p className="text-[1.75rem] leading-tight font-bold tabular-nums lg:text-[2rem]">
              {formatRupiah(dashboard.revenue.today)}
            </p>
            <p className="text-2xl font-bold tracking-tight">Judul halaman</p>
            <p className="font-bold">Judul bagian</p>
            <p>Teks isi, dipakai untuk hampir semua tulisan.</p>
            <p className="text-muted-foreground text-sm">
              Keterangan untuk catatan kecil.
            </p>
          </div>
        </Block>

        <Block id="tombol" title="Tombol">
          <div className="flex flex-wrap gap-3">
            <Button>
              <Plus aria-hidden />
              Order baru
            </Button>
            <Button variant="outline">
              <Pencil aria-hidden />
              Ubah
            </Button>
            <Button variant="ghost">Lewati</Button>
            <Button variant="destructive">
              <Trash2 aria-hidden />
              Batalkan order
            </Button>
            <Button variant="link">Lihat semua</Button>
            <Button disabled>Menyimpan…</Button>
            <Button size="lg">Simpan order</Button>
          </div>
        </Block>

        <Block id="status" title="Status">
          <Sub title="Cucian">
            <div className="flex flex-wrap gap-2">
              {[...STATUS_FLOW, "cancelled" as const].map((status) => (
                <StatusBadge key={status} status={status} />
              ))}
            </div>
          </Sub>
          <Sub title="Pembayaran">
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <PaymentText status="unpaid" remaining={48000} />
              <PaymentText status="partial" remaining={18000} />
              <PaymentText status="paid" remaining={0} />
            </div>
          </Sub>
        </Block>

        <section
          id="ringkasan"
          className="scroll-mt-32 space-y-3 lg:scroll-mt-6"
        >
          <h2 className="font-bold">Ringkasan</h2>
          <StatStrip
            label="Uang masuk"
            items={[
              {
                label: "Hari ini",
                value: formatRupiah(dashboard.revenue.today),
                hero: true,
              },
              {
                label: "Siap diambil",
                value: dashboard.readyForPickup,
                href: "?tahap=done#daftar",
              },
              {
                label: "Piutang",
                value: formatRupiah(dashboard.receivable.amount),
                note: `${dashboard.receivable.count} order`,
              },
            ]}
          />
        </section>

        <Block id="isian" title="Isian">
          <FormDemo />
        </Block>

        <section id="daftar" className="scroll-mt-32 space-y-4 lg:scroll-mt-6">
          <h2 className="font-bold">Daftar</h2>
          <TabNav
            label="Tahap cucian"
            items={[undefined, ...STATUS_FLOW].map((status) => ({
              href: `?tahap=${status ?? "semua"}#daftar`,
              label: status ? STATUS_LABELS[status] : "Semua",
              count: status
                ? orders.filter((o) => o.status === status).length
                : orders.length,
              active: status === stage,
            }))}
          />
          <OrderListDemo
            key={`${stage}-${page}`}
            orders={matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
            opened={orders.find((o) => o.id === params.order) ?? null}
            now={new Date()}
            baseHref={listHref(page)}
          />
          <Pagination
            page={page}
            pageCount={pageCount}
            hrefFor={(to) => `${listHref(to)}#daftar`}
          />
        </section>

        <Block id="dialog" title="Dialog dan pemberitahuan">
          <DialogDemo />
        </Block>

        <section id="keadaan" className="scroll-mt-32 space-y-4 lg:scroll-mt-6">
          <h2 className="font-bold">Keadaan</h2>
          <Banner tone="info" title="Nota sudah dikirim.">
            Pelanggan menerimanya lewat WhatsApp.
          </Banner>
          <Banner
            tone="warning"
            title="Langganan berakhir 3 hari lagi."
            action={<Button variant="outline">Perpanjang</Button>}
          >
            Sisa harinya tidak hangus.
          </Banner>
          <Banner tone="danger" title="WhatsApp terputus.">
            Pesan ke pelanggan belum terkirim.
          </Banner>
          <DataListSkeleton rows={3} />
          <EmptyState
            title="Belum ada order hari ini"
            action={
              <Button>
                <Plus aria-hidden />
                Buat order pertama
              </Button>
            }
          >
            Catat cucian pertama. Total dan estimasi selesai dihitung otomatis.
          </EmptyState>
        </section>
      </main>
    </div>
  );
}

function Block({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-32 lg:scroll-mt-6">
      <Section title={title}>{children}</Section>
    </div>
  );
}

function Sub({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </div>
  );
}
