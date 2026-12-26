/**
 * Bentuk data dari skema §13.2 untuk tampilan. Id dan jumlah pecahan berupa string, uang rupiah
 * bulat, dan waktu berupa Date. Password, token perangkat, dan token sesi sengaja tidak ada.
 */
export type Id = string;

export type LaundryStatus = "active" | "suspended";
export type UserRole = "super_admin" | "owner" | "cashier";
export type SubscriptionStatus =
  "trial" | "active" | "grace" | "expired" | "cancelled";
export type SubscriptionPaymentStatus = "pending" | "approved" | "rejected";
export type ServiceUnit = "kg" | "pcs" | "pair" | "meter";
export type OrderStatus =
  "received" | "washing" | "ironing" | "done" | "picked_up" | "cancelled";
export type PaymentStatus = "unpaid" | "partial" | "paid";
export type PaymentMethod = "cash" | "qris" | "transfer";
export type WaProvider = "fonnte" | "waha";
export type WaDeviceStatus = "connected" | "disconnected";
export type MessageEvent =
  "order_received" | "order_done" | "pickup_reminder" | "payment_received";
export type NotificationEvent = MessageEvent | "subscription_reminder";
export type NotificationStatus = "queued" | "sent" | "failed";

export type Laundry = {
  id: Id;
  name: string;
  slug: string;
  ownerName: string;
  /** Format 628xx. */
  phone: string;
  email: string;
  address: string | null;
  openingHours: string | null;
  logoPath: string | null;
  qrisPath: string | null;
  bankName: string | null;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  invoicePrefix: string;
  weightRounding: "0.1" | "0.5" | "1";
  receiptFooter: string | null;
  status: LaundryStatus;
  createdAt: Date;
};

export type User = {
  id: Id;
  /** null untuk admin LaundryKu. */
  laundryId: Id | null;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: Date | null;
};

export type Plan = {
  id: Id;
  code: string;
  name: string;
  priceMonthly: number;
  features: Record<string, boolean>;
  /** null = tidak terbatas. */
  maxCashiers: number | null;
  isActive: boolean;
};

export type Subscription = {
  id: Id;
  laundryId: Id;
  planId: Id;
  status: SubscriptionStatus;
  startsAt: Date;
  endsAt: Date;
  trialEndsAt: Date | null;
};

export type SubscriptionPayment = {
  id: Id;
  subscriptionId: Id;
  planId: Id;
  amount: number;
  months: number;
  method: PaymentMethod;
  proofPath: string;
  status: SubscriptionPaymentStatus;
  reviewedById: Id | null;
  reviewedAt: Date | null;
  note: string | null;
};

export type Service = {
  id: Id;
  laundryId: Id;
  name: string;
  unit: ServiceUnit;
  price: number;
  durationHours: number;
  /** Mis. "2" atau "2.5". */
  minQty: string;
  isActive: boolean;
  sortOrder: number;
};

export type Customer = {
  id: Id;
  laundryId: Id;
  name: string;
  phone: string;
  address: string | null;
  notes: string | null;
  waOptOut: boolean;
  createdAt: Date;
};

export type OrderItem = {
  id: Id;
  orderId: Id;
  serviceId: Id;
  /** Nama, satuan, dan harga disalin saat order dibuat (§13.3). */
  serviceName: string;
  unit: ServiceUnit;
  qty: string;
  price: number;
  subtotal: number;
};

export type Payment = {
  id: Id;
  laundryId: Id;
  orderId: Id;
  amount: number;
  method: PaymentMethod;
  cashReceived: number | null;
  change: number | null;
  proofPath: string | null;
  receivedById: Id;
  paidAt: Date;
};

export type OrderStatusLog = {
  id: Id;
  orderId: Id;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  changedById: Id;
  createdAt: Date;
};

export type Order = {
  id: Id;
  laundryId: Id;
  customerId: Id;
  code: string;
  publicToken: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: number;
  discount: number;
  total: number;
  paidAmount: number;
  notes: string | null;
  estimatedDoneAt: Date;
  doneAt: Date | null;
  pickedUpAt: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  reminderCount: number;
  createdById: Id;
  createdAt: Date;
};

/** Order beserta relasinya, bentuk yang dipakai layar daftar dan detail. */
export type OrderDetail = Order & {
  customer: Customer;
  items: OrderItem[];
  payments: Payment[];
  statusLogs: OrderStatusLog[];
};

export type WaDevice = {
  id: Id;
  laundryId: Id;
  provider: WaProvider;
  phone: string;
  status: WaDeviceStatus;
  lastCheckedAt: Date | null;
};

export type MessageTemplate = {
  id: Id;
  laundryId: Id;
  event: MessageEvent;
  body: string;
  isActive: boolean;
};

export type Notification = {
  id: Id;
  laundryId: Id;
  orderId: Id | null;
  customerPhone: string;
  event: NotificationEvent;
  body: string;
  status: NotificationStatus;
  providerMessageId: string | null;
  error: string | null;
  attempts: number;
  sentAt: Date | null;
  createdAt: Date;
};

export type ActivityLog = {
  id: Id;
  laundryId: Id;
  userId: Id;
  action: string;
  subjectType: string;
  subjectId: Id;
  changes: unknown;
  createdAt: Date;
};
