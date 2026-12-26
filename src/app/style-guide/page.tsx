import {
  CircleAlert,
  CircleCheck,
  HandCoins,
  Inbox,
  Pencil,
  Plus,
  Trash2,
  Wallet,
  WashingMachine,
} from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { PaymentLabel } from "@/components/app/payment-badge";
import { RevenueChart } from "@/components/app/revenue-chart";
import { Section } from "@/components/app/section";
import { StatusBadge } from "@/components/app/status-badge";
import { FormDemo, OrderDemo } from "@/components/style-guide/demos";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MotionProvider } from "@/components/ui/motion";
import { StatCard } from "@/components/ui/stat-card";
import {
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
} from "@/components/ui/table";
import { type Tone, TONES } from "@/components/ui/tone";
import { Wordmark } from "@/components/wordmark";
import { getDashboard } from "@/data/dashboard";
import { getOrders } from "@/data/orders";
import { formatDate, formatRupiah } from "@/lib/format";
import { STATUS_FLOW } from "@/lib/order-status";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Style guide",
  robots: { index: false },
};

const PALETTE = [
  { name: "Utama", token: "primary", hex: "#2563EB", color: "bg-primary" },
  {
    name: "Aksen",
    token: "brand-accent",
    hex: "#14B8A6",
    color: "bg-brand-accent",
  },
  { name: "Teks", token: "foreground", hex: "#0F172A", color: "bg-foreground" },
  {
    name: "Teks sekunder",
    token: "muted-foreground",
    hex: "#64748B",
    color: "bg-muted-foreground",
  },
  {
    name: "Latar",
    token: "background",
    hex: "#F8FAFC",
    color: "bg-background",
  },
  { name: "Kartu", token: "card", hex: "#FFFFFF", color: "bg-card" },
  { name: "Sukses", token: "success", hex: "#16A34A", color: "bg-success" },
  { name: "Peringatan", token: "warning", hex: "#F59E0B", color: "bg-warning" },
  {
    name: "Bahaya",
    token: "destructive",
    hex: "#DC2626",
    color: "bg-destructive",
  },
  { name: "Pita judul", token: "band", hex: "#1D4ED8", color: "bg-band" },
  {
    name: "Menu samping",
    token: "sidebar",
    hex: "#1E3A8A",
    color: "bg-sidebar",
  },
];

const TONE_NAMES: Record<Tone, string> = {
  blue: "Biru",
  teal: "Toska",
  green: "Hijau",
  amber: "Kuning",
  violet: "Ungu",
  rose: "Merah",
};

const NAV = [
  ["warna", "Warna"],
  ["huruf", "Huruf"],
  ["tombol", "Tombol"],
  ["kartu", "Kartu"],
  ["badge", "Badge"],
  ["form", "Form"],
  ["tabel", "Tabel"],
  ["keadaan", "Keadaan"],
] as const;

export default async function StyleGuidePage() {
  await connection(); // data mock dihitung dari hari ini, jangan dibekukan saat build
  const [orders, dashboard] = await Promise.all([getOrders(), getDashboard()]);
  const demo = orders.find((o) => o.status === "received")!;

  return (
    <MotionProvider>
      <div className="isolate overflow-x-clip">
        <header className="band bg-band text-band-foreground">
          <div className="mx-auto flex h-16 max-w-5xl items-center px-4 md:px-8">
            <Wordmark inverted />
          </div>
        </header>
        <main className="mx-auto max-w-5xl space-y-6 px-4 pt-2 pb-16 md:px-8">
          <PageHeader
            title="Style guide"
            description="Acuan warna dan komponen LaundryKu. Isinya data contoh."
          />
          <nav
            aria-label="Bagian"
            className="bg-card shadow-card flex [scrollbar-width:none] gap-1 overflow-x-auto rounded-xl border p-1"
          >
            {NAV.map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                className="hover:bg-tone-blue-soft hover:text-tone-blue-ink focus-visible:ring-ring/50 flex h-11 shrink-0 items-center rounded-lg px-4 text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
              >
                {label}
              </a>
            ))}
          </nav>

          <Block id="warna" title="Warna">
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {PALETTE.map(({ name, token, hex, color }) => (
                <li key={token} className="flex items-center gap-3">
                  <span
                    className={cn("size-12 shrink-0 rounded-lg border", color)}
                  />
                  <span className="min-w-0 text-sm">
                    <span className="block font-semibold">{name}</span>
                    <span className="text-muted-foreground block tabular-nums">
                      {hex}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <Sub title="Nada kartu dan ikon">
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {(Object.keys(TONES) as Tone[]).map((tone) => (
                  <li
                    key={tone}
                    className={cn(
                      "flex items-center gap-2 rounded-lg p-3 text-sm font-semibold",
                      TONES[tone].soft,
                      TONES[tone].ink,
                    )}
                  >
                    <span
                      className={cn("size-5 rounded-md", TONES[tone].chip)}
                    />
                    {TONE_NAMES[tone]}
                  </li>
                ))}
              </ul>
            </Sub>
          </Block>

          <Block id="huruf" title="Huruf">
            <div className="space-y-3">
              <p className="text-3xl font-bold tracking-tight tabular-nums">
                Rp1.704.300
              </p>
              <p className="text-2xl font-bold tracking-tight">
                Judul halaman, Plus Jakarta Sans
              </p>
              <p className="text-lg font-semibold">Judul bagian</p>
              <p>Teks isi 16 px, dipakai untuk hampir semua tulisan.</p>
              <p className="text-muted-foreground text-sm">
                Keterangan 14 px untuk catatan kecil.
              </p>
            </div>
          </Block>

          <Block id="tombol" title="Tombol">
            <div className="flex flex-wrap gap-3">
              <Button>
                <Plus aria-hidden />
                Order baru
              </Button>
              <Button variant="accent">
                <CircleCheck aria-hidden />
                Tandai selesai
              </Button>
              <Button variant="outline">
                <Pencil aria-hidden />
                Ubah
              </Button>
              <Button variant="secondary">Batal</Button>
              <Button variant="ghost">Lewati</Button>
              <Button variant="destructive">
                <Trash2 aria-hidden />
                Batalkan order
              </Button>
              <Button variant="link">Lihat semua</Button>
              <Button disabled>Menyimpan</Button>
            </div>
            <Sub title="Di atas pita biru">
              <div className="band bg-band flex flex-wrap gap-3 rounded-lg p-4">
                <Button>Order baru</Button>
                <Button variant="outline">Piutang</Button>
                <Button variant="ghost">Lewati</Button>
              </div>
            </Sub>
          </Block>

          <Block id="kartu" title="Kartu">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
              <StatCard
                label="Omzet hari ini"
                value={formatRupiah(dashboard.revenue.today)}
                icon={Wallet}
                tone="blue"
                className="max-sm:[&_.text-2xl]:text-lg"
              />
              <StatCard
                label="Diproses"
                value={dashboard.inProgress}
                icon={WashingMachine}
                tone="violet"
              />
              <StatCard
                label="Siap diambil"
                value={dashboard.readyForPickup}
                icon={Inbox}
                tone="green"
              />
              <StatCard
                label={`Piutang, ${dashboard.receivable.count} order`}
                value={formatRupiah(dashboard.receivable.amount)}
                icon={HandCoins}
                tone="amber"
                className="max-sm:[&_.text-2xl]:text-lg"
              />
            </div>
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <Card className="p-4 sm:p-6">
                <h3 className="mb-4 font-semibold">Omzet 30 hari terakhir</h3>
                <RevenueChart points={dashboard.chart} />
              </Card>
              <OrderDemo initial={demo} />
            </div>
          </Block>

          <Block id="badge" title="Badge">
            <Sub title="Status cucian">
              <div className="flex flex-wrap gap-2">
                {[...STATUS_FLOW, "cancelled" as const].map((status) => (
                  <StatusBadge key={status} status={status} />
                ))}
              </div>
            </Sub>
            <Sub title="Status bayar">
              <div className="flex flex-wrap gap-2">
                <PaymentLabel status="unpaid" />
                <PaymentLabel status="partial" />
                <PaymentLabel status="paid" />
              </div>
            </Sub>
          </Block>

          <Block id="form" title="Form">
            <FormDemo />
          </Block>

          <section id="tabel" className="scroll-mt-4 space-y-3">
            <h2 className="text-lg font-semibold">Tabel</h2>
            <Table label="Contoh tabel order">
              <TableHead>
                <TableRow>
                  <Th>Pelanggan</Th>
                  <Th>Nota</Th>
                  <Th>Masuk</Th>
                  <Th>Status</Th>
                  <Th>Bayar</Th>
                  <Th className="text-right">Total</Th>
                </TableRow>
              </TableHead>
              <TableBody>
                {orders.slice(0, 8).map((order) => (
                  <TableRow key={order.id}>
                    <Td>
                      <span className="flex items-center gap-3 font-medium">
                        <Avatar
                          name={order.customer.name}
                          className="size-8 text-xs"
                        />
                        {order.customer.name}
                      </span>
                    </Td>
                    <Td>{order.code}</Td>
                    <Td>{formatDate(order.createdAt)}</Td>
                    <Td>
                      <StatusBadge status={order.status} />
                    </Td>
                    <Td>
                      <PaymentLabel status={order.paymentStatus} />
                    </Td>
                    <Td className="text-right font-semibold">
                      {formatRupiah(order.total)}
                    </Td>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>

          <section id="keadaan" className="scroll-mt-4 space-y-3">
            <h2 className="text-lg font-semibold">Keadaan</h2>
            <div className="border-warning/50 bg-payment-partial-soft flex items-center gap-3 rounded-xl border p-4">
              <CircleAlert
                className="text-payment-partial size-5 shrink-0"
                aria-hidden
              />
              <p>
                <span className="font-semibold">
                  Langganan berakhir 3 hari lagi.
                </span>{" "}
                Perpanjang sekarang, sisa harinya tidak hangus.
              </p>
            </div>
            <EmptyState
              title="Belum ada order hari ini"
              action={
                <Button>
                  <Plus aria-hidden />
                  Buat order pertama
                </Button>
              }
            >
              Catat cucian pertama. Total dan estimasi selesai dihitung
              otomatis.
            </EmptyState>
          </section>
        </main>
      </div>
    </MotionProvider>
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
    <div id={id} className="scroll-mt-4">
      <Section title={title}>{children}</Section>
    </div>
  );
}

function Sub({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </div>
  );
}
