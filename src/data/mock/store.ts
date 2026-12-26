import {
  mockCustomers,
  mockLaundry,
  mockPlans,
  mockServices,
  mockSubscription,
  mockUsers,
} from "./master";
import { mockOrders } from "./orders";

function createStore(now = new Date()) {
  const services = structuredClone(mockServices);
  const customers = mockCustomers(now);
  return {
    laundry: mockLaundry(now),
    users: mockUsers(now),
    plans: structuredClone(mockPlans),
    subscription: mockSubscription(now),
    services,
    customers,
    orders: mockOrders(now, services, customers),
  };
}

/** Data di memori: berubah saat diklik, kembali seperti semula saat dimuat ulang. */
let store: ReturnType<typeof createStore> | undefined;
export const mockStore = () => (store ??= createStore());

export function resetMock(now?: Date) {
  store = createStore(now);
}

/** Id berikutnya untuk baris baru. */
export const nextId = (rows: { id: string }[]) =>
  String(Math.max(0, ...rows.map((row) => Number(row.id))) + 1);
