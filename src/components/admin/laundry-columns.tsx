import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Column } from "@/components/ui/data-list";
import { formatDate } from "@/lib/format";
import { daysLeftText } from "@/lib/laundry-list";
import { chatUrl } from "@/lib/whatsapp";
import type { AdminLaundry } from "@/server/admin";
import { StateBadge } from "./state-badge";

/** Sapaan siap kirim ke pemilik; tanggalnya disebut jika sebentar lagi berakhir. */
export function ownerMessage({
  ownerName,
  name,
  endsAt,
  paid,
}: {
  ownerName: string;
  name: string;
  /** Kosongkan jika tidak sedang akan berakhir. */
  endsAt?: Date;
  paid: boolean;
}) {
  const hello = `Halo ${ownerName}, kami dari LaundryKu.`;
  return endsAt
    ? `${hello} ${paid ? "Langganan" : "Masa coba"} ${name} berakhir ${formatDate(endsAt)}. Ada yang bisa kami bantu?`
    : hello;
}

export function ContactButton({
  phone,
  name,
  text,
}: {
  phone: string;
  name: string;
  text: string;
}) {
  return (
    <Button asChild variant="outline">
      <a
        href={chatUrl(phone, text)}
        target="_blank"
        rel="noreferrer"
        aria-label={`WhatsApp pemilik ${name}`}
      >
        <MessageCircle aria-hidden />
        WhatsApp
      </a>
    </Button>
  );
}

type Row = AdminLaundry & { orders?: number };

const NAME: Column<Row> = {
  key: "laundry",
  header: "Laundry",
  card: "title",
  cell: (l) => <span className="break-words">{l.name}</span>,
};
const STATE: Column<Row> = {
  key: "keadaan",
  header: "Keadaan",
  card: "side",
  cell: (l) => <StateBadge state={l.state} status={l.subscription?.status} />,
};
const PLAN: Column<Row> = {
  key: "paket",
  header: "Paket",
  card: "none",
  cell: (l) => (l.state === "active" ? l.subscription?.plan.name : "–"),
};
const CONTACT: Column<Row> = {
  key: "hubungi",
  header: <span className="sr-only">Hubungi</span>,
  card: "detail",
  align: "right",
  className: "max-lg:pt-2",
  cell: (l) => (
    <div className="max-lg:pt-2">
      <ContactButton
        phone={l.phone}
        name={l.name}
        text={ownerMessage({
          ownerName: l.ownerName,
          name: l.name,
          endsAt: l.endingSoon ? l.subscription?.endsAt : undefined,
          paid: l.state === "active",
        })}
      />
    </div>
  ),
};

export const LAUNDRY_COLUMNS: Column<Row>[] = [
  {
    ...NAME,
    cell: (l) => (
      <>
        <span className="block break-words">{l.name}</span>
        <span className="text-muted-foreground block text-sm font-normal break-words">
          {l.ownerName}
        </span>
      </>
    ),
  },
  STATE,
  PLAN,
  {
    key: "berakhir",
    header: "Berakhir",
    card: "detail",
    className: "lg:whitespace-nowrap",
    cell: (l) =>
      l.subscription && (
        <>
          <span className="lg:hidden">
            {l.state === "active" && `${l.subscription.plan.name}, `}
            sampai{" "}
          </span>
          {formatDate(l.subscription.endsAt)}
        </>
      ),
  },
  {
    key: "order",
    header: "Order bulan ini",
    card: "detail",
    align: "right",
    cell: (l) => (
      <>
        {l.orders}
        <span className="lg:hidden"> order bulan ini</span>
      </>
    ),
  },
  {
    key: "perhatian",
    header: "Perlu dilihat",
    card: "detail",
    cell: (l) =>
      l.attention.length > 0 && (
        <span className="text-payment-partial text-sm font-semibold">
          {l.attention.join(", ")}
        </span>
      ),
  },
];

/** Ringkasan: laundry yang sebaiknya dihubungi. */
export const ENDING_COLUMNS: Column<Row>[] = [
  NAME,
  STATE,
  PLAN,
  {
    key: "berakhir",
    header: "Berakhir",
    card: "detail",
    className: "lg:whitespace-nowrap",
    cell: (l) =>
      l.subscription &&
      `${formatDate(l.subscription.endsAt)}, ${daysLeftText(l.daysLeft ?? 0)}`,
  },
  CONTACT,
];
