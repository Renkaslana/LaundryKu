import { Prisma } from "@/generated/prisma/client";

/** Aturan isolasi tenant untuk tenantDb(). Prinsipnya fail-closed: yang tidak dikenal ditolak. */

export class TenantScopeError extends Error {
  override name = "TenantScopeError";
}

type Obj = Record<string, unknown>;

/** Model dengan kolom laundryId. Model lain ditangani khusus atau ditolak. */
export const TENANT_MODELS: ReadonlySet<string> = new Set<Prisma.ModelName>([
  "User",
  "Subscription",
  "SubscriptionPayment",
  "Service",
  "Customer",
  "Order",
  "OrderItem",
  "Payment",
  "OrderStatusLog",
  "WaDevice",
  "MessageTemplate",
  "Notification",
  "ActivityLog",
]);

/**
 * Relasi yang targetnya bukan milik tenant (tanpa FK komposit). Dari sini orang bisa
 * menyeberang, mis. subscription.plan.subscriptions = langganan semua laundry.
 * Hanya boleh dibaca kolom skalarnya, dan tidak boleh dipakai di where/orderBy.
 */
export const BOUNDARY_RELATIONS: Readonly<Record<string, Prisma.ModelName>> = {
  plan: "Plan",
  reviewedBy: "User",
  user: "User",
};

/** Berisi hash password dan token sesi. Hanya untuk Better Auth. */
export const FORBIDDEN_RELATIONS: ReadonlySet<string> = new Set([
  "sessions",
  "accounts",
  "twoFactors",
  "planLogs",
]);

/**
 * Nested write tidak lewat query extension, jadi hanya relasi di sini yang diizinkan, dan
 * hanya create/createMany: FK komposit membuat anak otomatis memakai laundryId induknya.
 * connect/set/update/dll ditolak karena bisa menarik baris milik laundry lain.
 */
export const NESTED_CREATES: Readonly<
  Record<string, Readonly<Record<string, Prisma.ModelName>>>
> = {
  Order: {
    items: "OrderItem",
    payments: "Payment",
    statusLogs: "OrderStatusLog",
    notifications: "Notification",
  },
  Subscription: { payments: "SubscriptionPayment" },
};

function isObj(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [value];
}

function scalarFields(model: string): Obj {
  const fields = (Prisma as unknown as Record<string, Obj | undefined>)[
    `${model}ScalarFieldEnum`
  ];
  if (!fields) throw new TenantScopeError(`Model tidak dikenal: ${model}`);
  return fields;
}

function assertBoundaryRead(relation: string, value: unknown) {
  if (typeof value === "boolean" || value === undefined) return;
  const scalars = scalarFields(BOUNDARY_RELATIONS[relation]!);
  const ok =
    isObj(value) &&
    Object.keys(value).every((key) => key === "select") &&
    isObj(value.select) &&
    Object.entries(value.select).every(
      ([key, v]) => Object.hasOwn(scalars, key) && typeof v === "boolean",
    );
  if (!ok) {
    throw new TenantScopeError(
      `Relasi "${relation}" hanya boleh dibaca kolomnya: { select: { kolom: true } }`,
    );
  }
}

/** Telusuri seluruh argumen baca dan tolak relasi yang keluar dari tenant. */
function assertSafeRead(value: unknown, inFilter: boolean) {
  if (Array.isArray(value)) {
    for (const item of value) assertSafeRead(item, inFilter);
    return;
  }
  if (!isObj(value)) return;
  for (const [key, child] of Object.entries(value)) {
    if (FORBIDDEN_RELATIONS.has(key)) {
      throw new TenantScopeError(
        `Relasi "${key}" tidak tersedia di tenantDb()`,
      );
    }
    if (Object.hasOwn(BOUNDARY_RELATIONS, key)) {
      if (inFilter) {
        throw new TenantScopeError(
          `Relasi "${key}" tidak boleh dipakai di where/orderBy`,
        );
      }
      assertBoundaryRead(key, child);
      continue;
    }
    assertSafeRead(
      child,
      inFilter || ["where", "orderBy", "having", "cursor"].includes(key),
    );
  }
}

function assertSafeData(model: string, data: unknown, laundryId: bigint) {
  if (!isObj(data)) throw new TenantScopeError(`data ${model} tidak valid`);
  const scalars = scalarFields(model);
  const nested = NESTED_CREATES[model] ?? {};

  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    if (key === "laundryId") {
      if (value !== laundryId) {
        throw new TenantScopeError("laundryId berbeda dari tenant aktif");
      }
      continue;
    }
    if (Object.hasOwn(scalars, key)) continue;

    const childModel = Object.hasOwn(nested, key) ? nested[key] : undefined;
    if (!childModel) {
      throw new TenantScopeError(
        `Relasi "${key}" tidak boleh ditulis lewat ${model}; pakai kolom id-nya (mis. customerId)`,
      );
    }
    if (!isObj(value)) {
      throw new TenantScopeError(`Nested write "${key}" tidak valid`);
    }
    for (const [op, payload] of Object.entries(value)) {
      if (payload === undefined) continue;
      if (op === "create") {
        for (const row of toArray(payload)) {
          assertSafeData(childModel, row, laundryId);
        }
      } else if (op === "createMany" && isObj(payload)) {
        for (const row of toArray(payload.data)) {
          assertSafeData(childModel, row, laundryId);
        }
      } else {
        throw new TenantScopeError(
          `Nested "${key}.${op}" tidak diizinkan di tenantDb()`,
        );
      }
    }
  }
}

function scopeWhere(where: unknown, filter: Obj): Obj {
  const base = isObj(where) ? where : {};
  const and = base.AND === undefined ? [] : toArray(base.AND);
  return { ...base, AND: [...and, filter] };
}

function scopeCreate(model: string, data: unknown, laundryId: bigint): unknown {
  if (Array.isArray(data)) {
    return data.map((row) => scopeCreate(model, row, laundryId));
  }
  assertSafeData(model, data, laundryId);
  return { ...(data as Obj), laundryId };
}

const READS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
]);
const DELETES = new Set(["delete", "deleteMany"]);
const CREATES = new Set(["create", "createMany", "createManyAndReturn"]);
const UPDATES = new Set(["update", "updateMany", "updateManyAndReturn"]);

/** Kembalikan argumen query yang sudah dikunci ke satu laundry, atau lempar TenantScopeError. */
export function scopeArgs(
  model: string | undefined,
  operation: string,
  rawArgs: unknown,
  laundryId: bigint,
): Obj {
  if (!model) {
    throw new TenantScopeError(
      `${operation} tidak diizinkan di tenantDb(): SQL mentah tidak bisa diisolasi otomatis`,
    );
  }
  const args = isObj(rawArgs) ? rawArgs : {};
  // data & create & update punya pemeriksaan sendiri (dan boleh memuat JSON bebas).
  const { data, create, update, ...readArgs } = args;
  assertSafeRead(readArgs, false);

  if (model === "Plan") {
    // Daftar paket sama untuk semua laundry; hanya kolomnya, tanpa relasi atau agregat.
    if (!["findUnique", "findFirst", "findMany"].includes(operation)) {
      throw new TenantScopeError(`Plan.${operation} hanya lewat adminDb()`);
    }
    if (
      mentionsKey(args, ["subscriptions", "subscriptionPayments", "_count"])
    ) {
      throw new TenantScopeError("Relasi Plan tidak tersedia di tenantDb()");
    }
    return args;
  }

  if (model === "Laundry") {
    if (operation === "update") {
      assertSafeData("Laundry", data, laundryId);
      if (isObj(data) && data.id !== undefined) {
        throw new TenantScopeError("id laundry tidak boleh diubah");
      }
    } else if (!READS.has(operation)) {
      throw new TenantScopeError(`Laundry.${operation} hanya lewat adminDb()`);
    }
    return { ...args, where: scopeWhere(args.where, { id: laundryId }) };
  }

  if (!TENANT_MODELS.has(model)) {
    throw new TenantScopeError(`${model} tidak tersedia di tenantDb()`);
  }

  const where = () => scopeWhere(args.where, { laundryId });

  if (READS.has(operation) || DELETES.has(operation)) {
    return { ...args, where: where() };
  }
  if (CREATES.has(operation)) {
    return { ...args, data: scopeCreate(model, data, laundryId) };
  }
  if (UPDATES.has(operation)) {
    assertSafeData(model, data, laundryId);
    return { ...args, where: where() };
  }
  if (operation === "upsert") {
    assertSafeData(model, update, laundryId);
    return {
      ...args,
      where: where(),
      create: scopeCreate(model, create, laundryId),
    };
  }
  throw new TenantScopeError(`${model}.${operation} belum didukung tenantDb()`);
}

function mentionsKey(value: unknown, keys: string[]): boolean {
  if (Array.isArray(value)) return value.some((v) => mentionsKey(v, keys));
  if (!isObj(value)) return false;
  return Object.entries(value).some(
    ([key, child]) => keys.includes(key) || mentionsKey(child, keys),
  );
}
