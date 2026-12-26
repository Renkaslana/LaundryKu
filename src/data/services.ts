import {
  type ActionResult,
  type ServiceInput,
  serviceSchema,
} from "@/lib/schemas";
import type { Service } from "@/types";
import { mockStore, nextId } from "./mock/store";
import { failure } from "./result";

export const getServices = async (): Promise<Service[]> =>
  structuredClone(
    mockStore().services.toSorted((a, b) => a.sortOrder - b.sortOrder),
  );

/** `id` null = layanan baru. */
export async function saveService(
  id: string | null,
  input: ServiceInput,
): Promise<ActionResult> {
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) return failure(parsed.error);
  const { services } = mockStore();
  const values = {
    ...parsed.data,
    price: Number(parsed.data.price),
    durationHours: Number(parsed.data.durationHours),
  };
  if (id === null) {
    const service: Service = {
      ...values,
      id: nextId(services),
      laundryId: mockStore().laundry.id,
      isActive: true,
      sortOrder: Math.max(0, ...services.map((s) => s.sortOrder)) + 1,
    };
    services.push(service);
    return { ok: true, id: service.id };
  }
  const service = services.find((s) => s.id === id);
  if (!service) return { ok: false, error: "Layanan tidak ditemukan" };
  Object.assign(service, values);
  return { ok: true, id };
}
