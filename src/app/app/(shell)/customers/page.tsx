import type { Metadata } from "next";
import { CustomersManager } from "@/components/app/customers-manager";
import { customerSearch } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Pelanggan" };

const PAGE_SIZE = 20;

export default async function CustomersPage({
  searchParams,
}: PageProps<"/app/customers">) {
  const { db } = await requireTenantPage("owner", "cashier");
  const params = await searchParams;
  const query =
    typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const where = customerSearch(query);

  const total = await db.customer.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(
    pageCount,
    Math.max(1, Math.trunc(Number(params.page)) || 1),
  );
  const customers = await db.customer.findMany({
    where,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  return (
    <CustomersManager
      customers={customers.map((c) => ({
        id: String(c.id),
        name: c.name,
        phone: c.phone,
        waOptOut: c.waOptOut,
      }))}
      {...{ query, page, pageCount, total }}
    />
  );
}
