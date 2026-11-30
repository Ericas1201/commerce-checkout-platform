import { MigrationInterface, QueryRunner } from 'typeorm';
import { IDENTITY_PERMISSIONS } from '../../../modules/identity/infrastructure/persistence/identity-permission.catalog';

export class InitialSchema1764432000000 implements MigrationInterface {
  name = 'InitialSchema1764432000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const statement of UP_STATEMENTS) {
      await queryRunner.query(statement);
    }

    const values = IDENTITY_PERMISSIONS.map(
      (permission) =>
        `(gen_random_uuid(), '${permission.identityType}', '${permission.permissionCode}', now(), now())`,
    ).join(', ');

    await queryRunner.query(
      `INSERT INTO "identity_permissions" ("id", "identity_type", "permission_code", "created_at", "updated_at") VALUES ${values}`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of DOWN_STATEMENTS) {
      await queryRunner.query(statement);
    }
  }
}

const UP_STATEMENTS = [
  `CREATE TABLE "users" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "email" text NOT NULL,
    "password_hash" text NOT NULL,
    "full_name" text NOT NULL,
    "phone" text NOT NULL,
    "token_version" integer NOT NULL DEFAULT 0,
    "failed_login_attempts" integer NOT NULL DEFAULT 0,
    "locked_until" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "UQ_users_email" UNIQUE ("email"),
    CONSTRAINT "CHK_users_email_lowercase" CHECK ("email" = lower("email")),
    CONSTRAINT "CHK_users_password_argon2id" CHECK ("password_hash" LIKE '$argon2id$%')
  )`,
  `CREATE TABLE "guest_sessions" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "token_version" integer NOT NULL DEFAULT 0,
    "expires_at" timestamptz NOT NULL,
    "closed_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX "IDX_guest_sessions_expires_at" ON "guest_sessions" ("expires_at")`,
  `CREATE TABLE "identity_permissions" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "identity_type" text NOT NULL,
    "permission_code" text NOT NULL,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "CHK_identity_permissions_type" CHECK ("identity_type" IN ('GUEST', 'USER')),
    CONSTRAINT "UQ_identity_permissions_type_code" UNIQUE ("identity_type", "permission_code")
  )`,
  `CREATE TABLE "password_reset_tokens" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "user_id" uuid NOT NULL REFERENCES "users" ("id"),
    "token_hash" text NOT NULL,
    "expires_at" timestamptz NOT NULL,
    "used_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "UQ_password_reset_tokens_hash" UNIQUE ("token_hash")
  )`,
  `CREATE TABLE "customers" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "user_id" uuid REFERENCES "users" ("id"),
    "guest_session_id" uuid REFERENCES "guest_sessions" ("id"),
    "full_name" text NOT NULL,
    "email" text NOT NULL,
    "phone" text NOT NULL,
    "address_line" text NOT NULL,
    "city" text NOT NULL,
    "region" text NOT NULL,
    "notes" text,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "CHK_customers_single_owner" CHECK (("user_id" IS NOT NULL) <> ("guest_session_id" IS NOT NULL))
  )`,
  `CREATE TABLE "products" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "sku" character varying(32) NOT NULL,
    "name" text NOT NULL,
    "description" text NOT NULL,
    "price_cents" integer NOT NULL,
    "is_available" boolean NOT NULL,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "UQ_products_sku" UNIQUE ("sku"),
    CONSTRAINT "CHK_products_sku" CHECK ("sku" ~ '^[A-Z0-9][A-Z0-9-]{2,31}$'),
    CONSTRAINT "CHK_products_price" CHECK ("price_cents" > 0)
  )`,
  `CREATE TABLE "product_images" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "product_id" uuid NOT NULL REFERENCES "products" ("id") ON DELETE CASCADE,
    "url" text NOT NULL,
    "sort_order" integer NOT NULL,
    "is_primary" boolean NOT NULL,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "CHK_product_images_sort_order" CHECK ("sort_order" >= 0)
  )`,
  `CREATE UNIQUE INDEX "UQ_product_images_primary" ON "product_images" ("product_id") WHERE "is_primary" = true`,
  `CREATE OR REPLACE FUNCTION enforce_max_product_images()
   RETURNS trigger
   LANGUAGE plpgsql
   AS $$
   BEGIN
     IF (
       SELECT COUNT(*)
       FROM "product_images"
       WHERE "product_id" = NEW."product_id"
         AND "id" IS DISTINCT FROM NEW."id"
     ) >= 5 THEN
       RAISE EXCEPTION 'A product cannot have more than 5 images';
     END IF;
     RETURN NEW;
   END;
   $$`,
  `CREATE TRIGGER "TRG_product_images_limit"
   BEFORE INSERT OR UPDATE ON "product_images"
   FOR EACH ROW
   EXECUTE FUNCTION enforce_max_product_images()`,
  `CREATE TABLE "inventory" (
    "product_id" uuid PRIMARY KEY REFERENCES "products" ("id"),
    "on_hand" integer NOT NULL,
    "reserved" integer NOT NULL,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "CHK_inventory_on_hand" CHECK ("on_hand" >= 0),
    CONSTRAINT "CHK_inventory_reserved" CHECK ("reserved" >= 0),
    CONSTRAINT "CHK_inventory_available" CHECK ("on_hand" >= "reserved")
  )`,
  `CREATE TABLE "carts" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "user_id" uuid REFERENCES "users" ("id"),
    "guest_session_id" uuid REFERENCES "guest_sessions" ("id"),
    "status" text NOT NULL,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "CHK_carts_status" CHECK ("status" IN ('ACTIVE', 'CHECKOUT', 'REPLACED')),
    CONSTRAINT "CHK_carts_single_owner" CHECK (("user_id" IS NOT NULL) <> ("guest_session_id" IS NOT NULL))
  )`,
  `CREATE UNIQUE INDEX "UQ_carts_active_user" ON "carts" ("user_id") WHERE "status" = 'ACTIVE'`,
  `CREATE UNIQUE INDEX "UQ_carts_active_guest" ON "carts" ("guest_session_id") WHERE "status" = 'ACTIVE'`,
  `CREATE TABLE "cart_items" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "cart_id" uuid NOT NULL REFERENCES "carts" ("id"),
    "product_id" uuid NOT NULL REFERENCES "products" ("id"),
    "quantity" integer NOT NULL,
    "reference_price_cents" integer NOT NULL,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "UQ_cart_items_cart_product" UNIQUE ("cart_id", "product_id"),
    CONSTRAINT "CHK_cart_items_quantity" CHECK ("quantity" >= 1),
    CONSTRAINT "CHK_cart_items_reference_price" CHECK ("reference_price_cents" > 0)
  )`,
  `CREATE INDEX "IDX_cart_items_cart_id" ON "cart_items" ("cart_id")`,
  `CREATE TABLE "orders" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "code" text NOT NULL,
    "user_id" uuid REFERENCES "users" ("id"),
    "guest_session_id" uuid REFERENCES "guest_sessions" ("id"),
    "customer_id" uuid NOT NULL REFERENCES "customers" ("id"),
    "customer_full_name" text NOT NULL,
    "customer_email" text NOT NULL,
    "customer_phone" text NOT NULL,
    "shipping_address_line" text NOT NULL,
    "shipping_city" text NOT NULL,
    "shipping_region" text NOT NULL,
    "shipping_notes" text,
    "status" text NOT NULL,
    "subtotal_cents" integer NOT NULL,
    "currency" text NOT NULL DEFAULT 'COP',
    "reservation_expires_at" timestamptz,
    "inventory_deducted_at" timestamptz,
    "unavailable_skus" text[] NOT NULL DEFAULT '{}',
    "guest_access_expires_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "UQ_orders_code" UNIQUE ("code"),
    CONSTRAINT "CHK_orders_status" CHECK ("status" IN ('PENDING_PAYMENT', 'ACCEPTED', 'ABANDONED', 'CANCELLED')),
    CONSTRAINT "CHK_orders_single_owner" CHECK (("user_id" IS NOT NULL) <> ("guest_session_id" IS NOT NULL)),
    CONSTRAINT "CHK_orders_subtotal" CHECK ("subtotal_cents" > 0),
    CONSTRAINT "CHK_orders_currency" CHECK ("currency" = 'COP'),
    CONSTRAINT "CHK_orders_reservation_while_pending" CHECK ("status" <> 'PENDING_PAYMENT' OR "reservation_expires_at" IS NOT NULL)
  )`,
  `CREATE INDEX "IDX_orders_status_reservation" ON "orders" ("status", "reservation_expires_at")`,
  `CREATE TABLE "order_items" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "order_id" uuid NOT NULL REFERENCES "orders" ("id"),
    "product_id" uuid NOT NULL REFERENCES "products" ("id"),
    "sku" text NOT NULL,
    "product_name" text NOT NULL,
    "product_description" text NOT NULL,
    "product_main_image_url" text,
    "quantity" integer NOT NULL,
    "unit_price_cents" integer NOT NULL,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "UQ_order_items_order_product" UNIQUE ("order_id", "product_id"),
    CONSTRAINT "CHK_order_items_quantity" CHECK ("quantity" >= 1),
    CONSTRAINT "CHK_order_items_unit_price" CHECK ("unit_price_cents" > 0)
  )`,
  `CREATE TABLE "payment_transactions" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "order_id" uuid NOT NULL REFERENCES "orders" ("id"),
    "attempt_number" integer NOT NULL,
    "reference" text NOT NULL,
    "amount_cents" integer NOT NULL,
    "currency" text NOT NULL DEFAULT 'COP',
    "status" text NOT NULL,
    "payment_provider_transaction_id" text,
    "integrity_signature" text,
    "closed_by_customer" boolean NOT NULL DEFAULT false,
    "last_verified_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "UQ_payment_transactions_order_attempt" UNIQUE ("order_id", "attempt_number"),
    CONSTRAINT "UQ_payment_transactions_reference" UNIQUE ("reference"),
    CONSTRAINT "CHK_payment_transactions_attempt" CHECK ("attempt_number" IN (1, 2, 3)),
    CONSTRAINT "CHK_payment_transactions_status" CHECK ("status" IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
    CONSTRAINT "CHK_payment_transactions_currency" CHECK ("currency" = 'COP'),
    CONSTRAINT "CHK_payment_transactions_amount" CHECK ("amount_cents" > 0)
  )`,
  `CREATE UNIQUE INDEX "UQ_payment_transactions_payment_provider" ON "payment_transactions" ("payment_provider_transaction_id") WHERE "payment_provider_transaction_id" IS NOT NULL`,
  `CREATE TABLE "webhook_receipts" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "dedup_key" text NOT NULL,
    "payload_hash" text NOT NULL,
    "processed_at" timestamptz NOT NULL,
    CONSTRAINT "UQ_webhook_receipts_dedup_key" UNIQUE ("dedup_key")
  )`,
  `CREATE TABLE "inventory_reservations" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "order_id" uuid NOT NULL REFERENCES "orders" ("id"),
    "status" text NOT NULL,
    "expires_at" timestamptz NOT NULL,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "UQ_inventory_reservations_order" UNIQUE ("order_id"),
    CONSTRAINT "CHK_inventory_reservations_status" CHECK ("status" IN ('ACTIVE', 'RELEASED', 'CONFIRMED'))
  )`,
  `CREATE TABLE "inventory_reservation_items" (
    "reservation_id" uuid NOT NULL REFERENCES "inventory_reservations" ("id"),
    "product_id" uuid NOT NULL REFERENCES "products" ("id"),
    "quantity" integer NOT NULL,
    PRIMARY KEY ("reservation_id", "product_id"),
    CONSTRAINT "CHK_inventory_reservation_items_quantity" CHECK ("quantity" >= 1)
  )`,
  `CREATE TABLE "deliveries" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "order_id" uuid NOT NULL REFERENCES "orders" ("id"),
    "status" text NOT NULL,
    "recipient_name" text NOT NULL,
    "phone" text NOT NULL,
    "address_line" text NOT NULL,
    "city" text NOT NULL,
    "region" text NOT NULL,
    "next_transition_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "UQ_deliveries_order" UNIQUE ("order_id"),
    CONSTRAINT "CHK_deliveries_status" CHECK ("status" IN ('PREPARING', 'SHIPPED', 'DELIVERED'))
  )`,
  `CREATE INDEX "IDX_deliveries_status_transition" ON "deliveries" ("status", "next_transition_at")`,
  `CREATE TABLE "audit_logs" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    "event_type" text NOT NULL,
    "actor_type" text NOT NULL,
    "actor_id" uuid,
    "correlation_id" text NOT NULL,
    "result" text NOT NULL,
    "ip_hash" text,
    "metadata" jsonb NOT NULL,
    "created_at" timestamptz NOT NULL,
    CONSTRAINT "CHK_audit_logs_actor_type" CHECK ("actor_type" IN ('GUEST', 'USER', 'SYSTEM')),
    CONSTRAINT "CHK_audit_logs_result" CHECK ("result" IN ('SUCCESS', 'FAILURE'))
  )`,
  `CREATE INDEX "IDX_audit_logs_event_created" ON "audit_logs" ("event_type", "created_at")`,
  `CREATE INDEX "IDX_audit_logs_correlation" ON "audit_logs" ("correlation_id")`,
];

const DOWN_STATEMENTS = [
  `DROP TABLE IF EXISTS "audit_logs"`,
  `DROP TABLE IF EXISTS "deliveries"`,
  `DROP TABLE IF EXISTS "inventory_reservation_items"`,
  `DROP TABLE IF EXISTS "inventory_reservations"`,
  `DROP TABLE IF EXISTS "webhook_receipts"`,
  `DROP TABLE IF EXISTS "payment_transactions"`,
  `DROP TABLE IF EXISTS "order_items"`,
  `DROP TABLE IF EXISTS "orders"`,
  `DROP TABLE IF EXISTS "cart_items"`,
  `DROP TABLE IF EXISTS "carts"`,
  `DROP TABLE IF EXISTS "inventory"`,
  `DROP TRIGGER IF EXISTS "TRG_product_images_limit" ON "product_images"`,
  `DROP FUNCTION IF EXISTS enforce_max_product_images()`,
  `DROP TABLE IF EXISTS "product_images"`,
  `DROP TABLE IF EXISTS "products"`,
  `DROP TABLE IF EXISTS "customers"`,
  `DROP TABLE IF EXISTS "password_reset_tokens"`,
  `DROP TABLE IF EXISTS "identity_permissions"`,
  `DROP TABLE IF EXISTS "guest_sessions"`,
  `DROP TABLE IF EXISTS "users"`,
];
