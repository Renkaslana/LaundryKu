import type { Laundry, Plan, Subscription, User } from "@/types";
import { mockStore } from "./mock/store";

export const getLaundry = async (): Promise<Laundry> =>
  structuredClone(mockStore().laundry);

export const getStaff = async (): Promise<User[]> =>
  structuredClone(mockStore().users.filter((u) => u.role === "cashier"));

export const getPlans = async (): Promise<Plan[]> =>
  structuredClone(mockStore().plans);

export const getSubscription = async (): Promise<Subscription> =>
  structuredClone(mockStore().subscription);
