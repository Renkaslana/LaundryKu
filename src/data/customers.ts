import {
  type ActionResult,
  type CustomerInput,
  customerSchema,
} from "@/lib/schemas";
import type { Customer } from "@/types";
import { mockStore, nextId } from "./mock/store";
import { failure } from "./result";

/** Cari nama atau nomor. "0812" dicari sebagai "62812". */
export async function getCustomers(query = ""): Promise<Customer[]> {
  const text = query.trim().toLowerCase();
  const digits = /^[\d\s()+-]+$/.test(text)
    ? text.replace(/\D/g, "").replace(/^0/, "62")
    : "";
  return structuredClone(
    mockStore()
      .customers.filter(
        (c) =>
          c.name.toLowerCase().includes(text) ||
          (digits !== "" && c.phone.includes(digits)),
      )
      .toSorted((a, b) => a.name.localeCompare(b.name, "id")),
  );
}

export async function getCustomer(id: string): Promise<Customer | null> {
  const customer = mockStore().customers.find((c) => c.id === id);
  return customer ? structuredClone(customer) : null;
}

/** `id` null = pelanggan baru. */
export async function saveCustomer(
  id: string | null,
  input: CustomerInput,
): Promise<ActionResult> {
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) return failure(parsed.error);
  const { customers, laundry } = mockStore();
  if (customers.some((c) => c.phone === parsed.data.phone && c.id !== id)) {
    const error = "Nomor ini sudah terdaftar atas pelanggan lain";
    return { ok: false, error, fieldErrors: { phone: [error] } };
  }
  const values = {
    ...parsed.data,
    address: parsed.data.address || null,
    notes: parsed.data.notes || null,
  };
  if (id === null) {
    const customer: Customer = {
      ...values,
      id: nextId(customers),
      laundryId: laundry.id,
      createdAt: new Date(),
    };
    customers.push(customer);
    return { ok: true, id: customer.id };
  }
  const customer = customers.find((c) => c.id === id);
  if (!customer) return { ok: false, error: "Pelanggan tidak ditemukan" };
  Object.assign(customer, values);
  return { ok: true, id };
}
