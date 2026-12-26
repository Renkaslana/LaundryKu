import {
  ChevronRight,
  type LucideIcon,
  MessageCircle,
  ReceiptText,
  Store,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { getWaDevice } from "@/server/queries";
import type { requireTenantPage } from "@/server/tenant";
import { PageHeader } from "./page-header";

const TOPICS = {
  profile: {
    label: "Profil usaha",
    text: "Logo, nama, nomor, alamat, jam buka",
    icon: Store,
  },
  payment: {
    label: "Pembayaran",
    text: "QRIS dan rekening untuk pelanggan",
    icon: Wallet,
  },
  receipt: {
    label: "Nota",
    text: "Kode nota, pembulatan berat, catatan",
    icon: ReceiptText,
  },
  whatsapp: {
    label: "WhatsApp",
    text: "Sambungan, isi pesan, riwayat",
    icon: MessageCircle,
  },
} satisfies Record<string, { label: string; text: string; icon: LucideIcon }>;

export type SettingsTopic = keyof typeof TOPICS;

/**
 * Kerangka Pengaturan: submenu di samping mulai 1024 px. Di bawah itu `/app/settings` menjadi daftar
 * menu dan setiap topik satu halaman. `isIndex` menandai halaman menu itu.
 */
export async function SettingsShell({
  db,
  topic,
  isIndex = false,
  children,
}: {
  db: Awaited<ReturnType<typeof requireTenantPage>>["db"];
  topic: SettingsTopic;
  isIndex?: boolean;
  children: ReactNode;
}) {
  const device = await getWaDevice(db);
  const isDisconnected = device?.status === "disconnected";
  return (
    <>
      {isIndex ? (
        <PageHeader title="Pengaturan" />
      ) : (
        <PageHeader
          title={
            <>
              <span className="lg:hidden">{TOPICS[topic].label}</span>
              <span className="max-lg:hidden">Pengaturan</span>
            </>
          }
          back={{ href: "/app/settings", label: "Pengaturan", phoneOnly: true }}
        />
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav
          aria-label="Pengaturan"
          className={cn("lg:sticky lg:top-6", !isIndex && "max-lg:hidden")}
        >
          <ul className="max-lg:bg-card max-lg:shadow-card max-lg:divide-y max-lg:overflow-hidden max-lg:rounded-xl max-lg:border lg:space-y-1">
            {Object.entries(TOPICS).map(
              ([key, { label, text, icon: Icon }]) => {
                const warn = key === "whatsapp" && isDisconnected;
                return (
                  <li key={key}>
                    <Link
                      href={`/app/settings/${key}`}
                      aria-current={key === topic ? "page" : undefined}
                      className="focus-visible:ring-ring/50 hover:bg-secondary lg:aria-[current=page]:bg-selected lg:aria-[current=page]:text-primary-strong flex items-center gap-3 font-semibold transition-colors duration-100 outline-none focus-visible:ring-[3px] focus-visible:ring-inset max-lg:min-h-16 max-lg:px-4 max-lg:py-3 lg:h-11 lg:rounded-md lg:px-3 lg:text-sm"
                    >
                      <Icon className="size-5 shrink-0" aria-hidden />
                      <span className="min-w-0 flex-1">
                        {label}
                        <span className="text-muted-foreground block text-sm font-normal lg:hidden">
                          {text}
                        </span>
                      </span>
                      {warn && (
                        <span className="text-destructive flex items-center gap-1.5 text-sm font-semibold">
                          <span
                            className="bg-destructive size-2 rounded-full"
                            aria-hidden
                          />
                          Terputus
                        </span>
                      )}
                      <ChevronRight
                        className="text-muted-foreground size-4 shrink-0 lg:hidden"
                        aria-hidden
                      />
                    </Link>
                  </li>
                );
              },
            )}
          </ul>
        </nav>
        <div
          className={cn(
            "min-w-0 space-y-3 md:space-y-4",
            isIndex && "max-lg:hidden",
          )}
        >
          {children}
        </div>
      </div>
    </>
  );
}
