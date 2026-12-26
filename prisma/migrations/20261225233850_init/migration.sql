-- CreateEnum
CREATE TYPE "laundry_status" AS ENUM ('active', 'suspended');

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('super_admin', 'owner', 'cashier');

-- CreateEnum
CREATE TYPE "subscription_status" AS ENUM ('trial', 'active', 'grace', 'expired', 'cancelled');

-- CreateEnum
CREATE TYPE "subscription_payment_status" AS ENUM ('pending', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "service_unit" AS ENUM ('kg', 'pcs', 'pair', 'meter');

-- CreateEnum
CREATE TYPE "order_status" AS ENUM ('received', 'washing', 'ironing', 'done', 'picked_up', 'cancelled');

-- CreateEnum
CREATE TYPE "payment_status" AS ENUM ('unpaid', 'partial', 'paid');

-- CreateEnum
CREATE TYPE "payment_method" AS ENUM ('cash', 'qris', 'transfer');

-- CreateEnum
CREATE TYPE "wa_provider" AS ENUM ('fonnte', 'waha');

-- CreateEnum
CREATE TYPE "wa_device_status" AS ENUM ('connected', 'disconnected');

-- CreateEnum
CREATE TYPE "message_event" AS ENUM ('order_received', 'order_done', 'pickup_reminder', 'payment_received');

-- CreateEnum
CREATE TYPE "notification_event" AS ENUM ('order_received', 'order_done', 'pickup_reminder', 'payment_received', 'subscription_reminder');

-- CreateEnum
CREATE TYPE "notification_status" AS ENUM ('queued', 'sent', 'failed');

-- CreateTable
CREATE TABLE "laundries" (
    "id" BIGSERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "owner_name" VARCHAR(100) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "address" TEXT,
    "logo_path" VARCHAR(255),
    "qris_path" VARCHAR(255),
    "bank_name" VARCHAR(50),
    "bank_account_name" VARCHAR(100),
    "bank_account_number" VARCHAR(50),
    "invoice_prefix" VARCHAR(10) NOT NULL DEFAULT 'LD',
    "weight_rounding" DECIMAL(3,2) NOT NULL DEFAULT 0.10,
    "receipt_footer" TEXT,
    "status" "laundry_status" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "laundries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" BIGSERIAL NOT NULL,
    "laundry_id" BIGINT,
    "name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "phone" VARCHAR(20),
    "role" "user_role" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plans" (
    "id" BIGSERIAL NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "price_monthly" DECIMAL(12,2) NOT NULL,
    "features" JSONB NOT NULL,
    "max_cashiers" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" BIGSERIAL NOT NULL,
    "laundry_id" BIGINT NOT NULL DEFAULT (current_setting('app.laundry_id'::text))::bigint,
    "plan_id" BIGINT NOT NULL,
    "status" "subscription_status" NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "trial_ends_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_payments" (
    "id" BIGSERIAL NOT NULL,
    "laundry_id" BIGINT NOT NULL DEFAULT (current_setting('app.laundry_id'::text))::bigint,
    "subscription_id" BIGINT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "months" INTEGER NOT NULL DEFAULT 1,
    "method" "payment_method" NOT NULL,
    "proof_path" VARCHAR(255),
    "status" "subscription_payment_status" NOT NULL DEFAULT 'pending',
    "reviewed_by" BIGINT,
    "reviewed_at" TIMESTAMPTZ(3),
    "note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "services" (
    "id" BIGSERIAL NOT NULL,
    "laundry_id" BIGINT NOT NULL DEFAULT (current_setting('app.laundry_id'::text))::bigint,
    "name" VARCHAR(100) NOT NULL,
    "unit" "service_unit" NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "duration_hours" INTEGER NOT NULL,
    "min_qty" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" BIGSERIAL NOT NULL,
    "laundry_id" BIGINT NOT NULL DEFAULT (current_setting('app.laundry_id'::text))::bigint,
    "name" VARCHAR(100) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "address" TEXT,
    "notes" TEXT,
    "wa_opt_out" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" BIGSERIAL NOT NULL,
    "laundry_id" BIGINT NOT NULL DEFAULT (current_setting('app.laundry_id'::text))::bigint,
    "customer_id" BIGINT NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "public_token" CHAR(12) NOT NULL,
    "status" "order_status" NOT NULL DEFAULT 'received',
    "payment_status" "payment_status" NOT NULL DEFAULT 'unpaid',
    "subtotal" DECIMAL(12,2) NOT NULL,
    "discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL,
    "paid_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "estimated_done_at" TIMESTAMPTZ(3) NOT NULL,
    "done_at" TIMESTAMPTZ(3),
    "picked_up_at" TIMESTAMPTZ(3),
    "cancelled_at" TIMESTAMPTZ(3),
    "cancel_reason" TEXT,
    "reminder_count" SMALLINT NOT NULL DEFAULT 0,
    "created_by" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" BIGSERIAL NOT NULL,
    "laundry_id" BIGINT NOT NULL DEFAULT (current_setting('app.laundry_id'::text))::bigint,
    "order_id" BIGINT NOT NULL,
    "service_id" BIGINT NOT NULL,
    "service_name" VARCHAR(100) NOT NULL,
    "unit" "service_unit" NOT NULL,
    "qty" DECIMAL(8,2) NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" BIGSERIAL NOT NULL,
    "laundry_id" BIGINT NOT NULL DEFAULT (current_setting('app.laundry_id'::text))::bigint,
    "order_id" BIGINT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "method" "payment_method" NOT NULL,
    "cash_received" DECIMAL(12,2),
    "change" DECIMAL(12,2),
    "proof_path" VARCHAR(255),
    "received_by" BIGINT NOT NULL,
    "paid_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_status_logs" (
    "id" BIGSERIAL NOT NULL,
    "laundry_id" BIGINT NOT NULL DEFAULT (current_setting('app.laundry_id'::text))::bigint,
    "order_id" BIGINT NOT NULL,
    "from_status" "order_status",
    "to_status" "order_status" NOT NULL,
    "changed_by" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_status_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wa_devices" (
    "id" BIGSERIAL NOT NULL,
    "laundry_id" BIGINT NOT NULL DEFAULT (current_setting('app.laundry_id'::text))::bigint,
    "provider" "wa_provider" NOT NULL,
    "device_token" TEXT NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "status" "wa_device_status" NOT NULL DEFAULT 'disconnected',
    "last_checked_at" TIMESTAMPTZ(3),

    CONSTRAINT "wa_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_templates" (
    "id" BIGSERIAL NOT NULL,
    "laundry_id" BIGINT NOT NULL DEFAULT (current_setting('app.laundry_id'::text))::bigint,
    "event" "message_event" NOT NULL,
    "body" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "message_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" BIGSERIAL NOT NULL,
    "laundry_id" BIGINT NOT NULL DEFAULT (current_setting('app.laundry_id'::text))::bigint,
    "order_id" BIGINT,
    "customer_phone" VARCHAR(20) NOT NULL,
    "event" "notification_event" NOT NULL,
    "body" TEXT NOT NULL,
    "status" "notification_status" NOT NULL DEFAULT 'queued',
    "provider_message_id" VARCHAR(100),
    "error" TEXT,
    "attempts" SMALLINT NOT NULL DEFAULT 0,
    "sent_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_logs" (
    "id" BIGSERIAL NOT NULL,
    "laundry_id" BIGINT NOT NULL DEFAULT (current_setting('app.laundry_id'::text))::bigint,
    "user_id" BIGINT NOT NULL,
    "action" VARCHAR(100) NOT NULL,
    "subject_type" VARCHAR(50) NOT NULL,
    "subject_id" BIGINT NOT NULL,
    "changes" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "token" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "account_id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "access_token" TEXT,
    "refresh_token" TEXT,
    "id_token" TEXT,
    "access_token_expires_at" TIMESTAMPTZ(3),
    "refresh_token_expires_at" TIMESTAMPTZ(3),
    "scope" TEXT,
    "password" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verifications" (
    "id" BIGSERIAL NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "verifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "laundries_slug_key" ON "laundries"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_laundry_id_idx" ON "users"("laundry_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_id_laundry_id_key" ON "users"("id", "laundry_id");

-- CreateIndex
CREATE UNIQUE INDEX "plans_code_key" ON "plans"("code");

-- CreateIndex
CREATE INDEX "subscriptions_laundry_id_idx" ON "subscriptions"("laundry_id");

-- CreateIndex
CREATE INDEX "subscriptions_status_ends_at_idx" ON "subscriptions"("status", "ends_at");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_id_laundry_id_key" ON "subscriptions"("id", "laundry_id");

-- CreateIndex
CREATE INDEX "subscription_payments_laundry_id_idx" ON "subscription_payments"("laundry_id");

-- CreateIndex
CREATE INDEX "subscription_payments_subscription_id_idx" ON "subscription_payments"("subscription_id");

-- CreateIndex
CREATE INDEX "subscription_payments_status_idx" ON "subscription_payments"("status");

-- CreateIndex
CREATE INDEX "services_laundry_id_idx" ON "services"("laundry_id");

-- CreateIndex
CREATE UNIQUE INDEX "services_id_laundry_id_key" ON "services"("id", "laundry_id");

-- CreateIndex
CREATE UNIQUE INDEX "customers_id_laundry_id_key" ON "customers"("id", "laundry_id");

-- CreateIndex
CREATE UNIQUE INDEX "customers_laundry_id_phone_key" ON "customers"("laundry_id", "phone");

-- CreateIndex
CREATE UNIQUE INDEX "orders_public_token_key" ON "orders"("public_token");

-- CreateIndex
CREATE INDEX "orders_laundry_id_status_idx" ON "orders"("laundry_id", "status");

-- CreateIndex
CREATE INDEX "orders_laundry_id_created_at_idx" ON "orders"("laundry_id", "created_at");

-- CreateIndex
CREATE INDEX "orders_customer_id_idx" ON "orders"("customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "orders_id_laundry_id_key" ON "orders"("id", "laundry_id");

-- CreateIndex
CREATE UNIQUE INDEX "orders_laundry_id_code_key" ON "orders"("laundry_id", "code");

-- CreateIndex
CREATE INDEX "order_items_laundry_id_idx" ON "order_items"("laundry_id");

-- CreateIndex
CREATE INDEX "order_items_order_id_idx" ON "order_items"("order_id");

-- CreateIndex
CREATE INDEX "order_items_service_id_idx" ON "order_items"("service_id");

-- CreateIndex
CREATE INDEX "payments_laundry_id_paid_at_idx" ON "payments"("laundry_id", "paid_at");

-- CreateIndex
CREATE INDEX "payments_order_id_idx" ON "payments"("order_id");

-- CreateIndex
CREATE INDEX "order_status_logs_laundry_id_idx" ON "order_status_logs"("laundry_id");

-- CreateIndex
CREATE INDEX "order_status_logs_order_id_idx" ON "order_status_logs"("order_id");

-- CreateIndex
CREATE INDEX "wa_devices_laundry_id_idx" ON "wa_devices"("laundry_id");

-- CreateIndex
CREATE UNIQUE INDEX "message_templates_laundry_id_event_key" ON "message_templates"("laundry_id", "event");

-- CreateIndex
CREATE INDEX "notifications_laundry_id_created_at_idx" ON "notifications"("laundry_id", "created_at");

-- CreateIndex
CREATE INDEX "notifications_order_id_idx" ON "notifications"("order_id");

-- CreateIndex
CREATE INDEX "activity_logs_laundry_id_created_at_idx" ON "activity_logs"("laundry_id", "created_at");

-- CreateIndex
CREATE INDEX "activity_logs_user_id_idx" ON "activity_logs"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_key" ON "sessions"("token");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "accounts_user_id_idx" ON "accounts"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "accounts_provider_id_account_id_key" ON "accounts"("provider_id", "account_id");

-- CreateIndex
CREATE INDEX "verifications_identifier_idx" ON "verifications"("identifier");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_laundry_id_fkey" FOREIGN KEY ("laundry_id") REFERENCES "laundries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_laundry_id_fkey" FOREIGN KEY ("laundry_id") REFERENCES "laundries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_laundry_id_fkey" FOREIGN KEY ("laundry_id") REFERENCES "laundries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_subscription_id_laundry_id_fkey" FOREIGN KEY ("subscription_id", "laundry_id") REFERENCES "subscriptions"("id", "laundry_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "services" ADD CONSTRAINT "services_laundry_id_fkey" FOREIGN KEY ("laundry_id") REFERENCES "laundries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_laundry_id_fkey" FOREIGN KEY ("laundry_id") REFERENCES "laundries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_laundry_id_fkey" FOREIGN KEY ("laundry_id") REFERENCES "laundries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_laundry_id_fkey" FOREIGN KEY ("customer_id", "laundry_id") REFERENCES "customers"("id", "laundry_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_created_by_laundry_id_fkey" FOREIGN KEY ("created_by", "laundry_id") REFERENCES "users"("id", "laundry_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_laundry_id_fkey" FOREIGN KEY ("laundry_id") REFERENCES "laundries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_laundry_id_fkey" FOREIGN KEY ("order_id", "laundry_id") REFERENCES "orders"("id", "laundry_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_service_id_laundry_id_fkey" FOREIGN KEY ("service_id", "laundry_id") REFERENCES "services"("id", "laundry_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_laundry_id_fkey" FOREIGN KEY ("laundry_id") REFERENCES "laundries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_laundry_id_fkey" FOREIGN KEY ("order_id", "laundry_id") REFERENCES "orders"("id", "laundry_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_received_by_laundry_id_fkey" FOREIGN KEY ("received_by", "laundry_id") REFERENCES "users"("id", "laundry_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_status_logs" ADD CONSTRAINT "order_status_logs_laundry_id_fkey" FOREIGN KEY ("laundry_id") REFERENCES "laundries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_status_logs" ADD CONSTRAINT "order_status_logs_order_id_laundry_id_fkey" FOREIGN KEY ("order_id", "laundry_id") REFERENCES "orders"("id", "laundry_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_status_logs" ADD CONSTRAINT "order_status_logs_changed_by_laundry_id_fkey" FOREIGN KEY ("changed_by", "laundry_id") REFERENCES "users"("id", "laundry_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wa_devices" ADD CONSTRAINT "wa_devices_laundry_id_fkey" FOREIGN KEY ("laundry_id") REFERENCES "laundries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_templates" ADD CONSTRAINT "message_templates_laundry_id_fkey" FOREIGN KEY ("laundry_id") REFERENCES "laundries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_laundry_id_fkey" FOREIGN KEY ("laundry_id") REFERENCES "laundries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_order_id_laundry_id_fkey" FOREIGN KEY ("order_id", "laundry_id") REFERENCES "orders"("id", "laundry_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_laundry_id_fkey" FOREIGN KEY ("laundry_id") REFERENCES "laundries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Tidak bisa dinyatakan di schema.prisma: hanya super_admin yang boleh (dan wajib) tanpa laundry.
ALTER TABLE "users" ADD CONSTRAINT "users_role_laundry_check" CHECK (("role" = 'super_admin') = ("laundry_id" IS NULL));
