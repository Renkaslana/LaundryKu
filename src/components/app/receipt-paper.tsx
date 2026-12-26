import { cn } from "@/lib/utils";
import type { Receipt } from "@/server/receipt";

/**
 * Nota di layar, dipakai halaman cetak dan contoh di Pengaturan. 58 mm dengan area cetak 48 mm; hitam
 * murni karena printer thermal tidak punya abu-abu.
 */
export function ReceiptPaper({
  receipt,
  qr,
}: {
  receipt: Omit<Receipt, "statusUrl">;
  qr: string;
}) {
  const { laundry } = receipt;
  return (
    <article
      id="nota"
      className="mx-auto w-[58mm] bg-white p-[5mm] text-[11px] leading-snug text-black tabular-nums shadow-sm print:mx-0 print:shadow-none"
    >
      <header className="text-center break-words">
        <h2 className="text-[15px] font-bold">{laundry.name}</h2>
        {laundry.address && (
          <p className="whitespace-pre-line">{laundry.address}</p>
        )}
        <p>{laundry.phone}</p>
      </header>
      <Section>
        <p className="text-[13px] font-bold">{receipt.code}</p>
        {receipt.info.map(({ label, value }) => (
          <p key={label} className="break-words">
            {label}: {value}
          </p>
        ))}
      </Section>
      <Section>
        <ul className="space-y-1">
          {receipt.items.map((item) => (
            <li key={item.id}>
              <p className="break-words">{item.name}</p>
              <p className="flex justify-between gap-2">
                <span>{item.detail}</span>
                <span>{item.subtotal}</span>
              </p>
            </li>
          ))}
        </ul>
      </Section>
      <Section>
        <dl>
          {receipt.totals.map(({ label, value, strong }, i) => (
            <div
              key={i}
              className={cn(
                "flex justify-between gap-2",
                strong && "text-[13px] font-bold",
              )}
            >
              <dt>{label}</dt>
              <dd className="shrink-0">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-center text-[13px] font-bold">
          {receipt.paymentLabel}
        </p>
      </Section>
      {receipt.notes && (
        <Section>
          <p className="break-words whitespace-pre-line">
            Catatan: {receipt.notes}
          </p>
        </Section>
      )}
      <Section>
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG data URL */}
        <img
          src={qr}
          alt="QR ke halaman status cucian"
          className="mx-auto size-[30mm]"
        />
        <p className="text-center">Pindai untuk cek status cucian</p>
        {laundry.footer && (
          <p className="mt-2 text-center break-words whitespace-pre-line">
            {laundry.footer}
          </p>
        )}
      </Section>
    </article>
  );
}

function Section({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-2 border-t border-dashed border-black pt-2">
      {children}
    </div>
  );
}
