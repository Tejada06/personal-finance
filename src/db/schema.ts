import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  char,
  customType,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
  toDriver(value: Uint8Array): Buffer {
    return Buffer.from(value);
  },
  fromDriver(value: Buffer): Uint8Array {
    return new Uint8Array(value);
  },
});

export const accountTypeEnum = pgEnum("account_type", [
  "debit",
  "cash",
  "savings",
  "credit_card",
]);

export const categoryTypeEnum = pgEnum("category_type", ["income", "expense"]);

export const recurringFrequencyEnum = pgEnum("recurring_frequency", [
  "weekly",
  "biweekly",
  "monthly",
  "yearly",
]);

export const transactionTypeEnum = pgEnum("transaction_type", [
  "income",
  "expense",
  "transfer",
  "cc_payment",
  "adjustment",
]);

export const installmentPlanStatusEnum = pgEnum("installment_plan_status", [
  "active",
  "completed",
  "cancelled_early",
]);

export const transactionStatusEnum = pgEnum("transaction_status", [
  "posted",
  "needs_review",
  "pending_confirmation",
]);

export const accounts = pgTable("accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  type: accountTypeEnum("type").notNull(),
  initialBalanceCents: integer("initial_balance_cents").notNull().default(0),
  creditLimitCents: integer("credit_limit_cents"),
  cutoffDay: smallint("cutoff_day"),
  paymentDueDay: smallint("payment_due_day"),
  shortcutAlias: text("shortcut_alias").unique(),
  isDefaultShortcut: boolean("is_default_shortcut").notNull().default(false),
  isArchived: boolean("is_archived").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const categories = pgTable("categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  type: categoryTypeEnum("type").notNull(),
  icon: text("icon").notNull().default("tag"),
  color: text("color").notNull().default("#10b981"),
  sortOrder: integer("sort_order").notNull().default(0),
  monthlyBudgetCents: integer("monthly_budget_cents"),
});

export const tags = pgTable("tags", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
});

export const installmentPlans = pgTable("installment_plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  accountId: uuid("account_id")
    .notNull()
    .references(() => accounts.id, { onDelete: "restrict" }),
  categoryId: uuid("category_id")
    .notNull()
    .references(() => categories.id, { onDelete: "restrict" }),
  description: text("description").notNull(),
  merchantName: text("merchant_name"),
  totalAmountCents: integer("total_amount_cents").notNull(),
  totalInstallments: smallint("total_installments").notNull(),
  status: installmentPlanStatusEnum("status").notNull().default("active"),
  startDate: date("start_date", { mode: "string" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const recurringTemplates = pgTable("recurring_templates", {
  id: uuid("id").defaultRandom().primaryKey(),
  accountId: uuid("account_id")
    .notNull()
    .references(() => accounts.id, { onDelete: "restrict" }),
  categoryId: uuid("category_id")
    .notNull()
    .references(() => categories.id, { onDelete: "restrict" }),
  type: categoryTypeEnum("type").notNull(),
  description: text("description").notNull(),
  merchantName: text("merchant_name"),
  estimatedAmountCents: integer("estimated_amount_cents").notNull(),
  frequency: recurringFrequencyEnum("frequency").notNull(),
  dayOfMonth: smallint("day_of_month"),
  nextDueDate: date("next_due_date", { mode: "string" }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "restrict" }),
    transferAccountId: uuid("transfer_account_id").references(() => accounts.id, {
      onDelete: "restrict",
    }),
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    installmentPlanId: uuid("installment_plan_id").references(
      () => installmentPlans.id,
      { onDelete: "cascade" }
    ),
    installmentNumber: smallint("installment_number"),
    recurringTemplateId: uuid("recurring_template_id").references(
      () => recurringTemplates.id,
      { onDelete: "set null" }
    ),
    type: transactionTypeEnum("type").notNull(),
    status: transactionStatusEnum("status").notNull().default("posted"),
    amountCents: integer("amount_cents").notNull(),
    originalAmount: numeric("original_amount", { precision: 12, scale: 2 }),
    originalCurrency: char("original_currency", { length: 3 }),
    merchantName: text("merchant_name"),
    merchantNormalized: text("merchant_normalized"),
    description: text("description"),
    dedupFingerprint: text("dedup_fingerprint"),
    transactionDate: date("transaction_date", { mode: "string" }).notNull(),
    statementCycleDate: date("statement_cycle_date", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_tx_account_date").on(table.accountId, table.transactionDate),
    index("idx_tx_cc_cycle").on(table.accountId, table.statementCycleDate),
    index("idx_tx_status").on(table.status),
    index("idx_tx_merchant_norm").on(table.merchantNormalized, table.createdAt),
    index("idx_tx_dedup").on(table.dedupFingerprint, table.createdAt),
    uniqueIndex("uq_tx_recurring_due")
      .on(table.recurringTemplateId, table.transactionDate)
      .where(sql`${table.recurringTemplateId} IS NOT NULL`),
  ]
);

export const transactionTags = pgTable(
  "transaction_tags",
  {
    transactionId: uuid("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.transactionId, table.tagId] })]
);

export const passkeys = pgTable("passkeys", {
  id: uuid("id").defaultRandom().primaryKey(),
  credentialId: text("credential_id").notNull().unique(),
  publicKey: bytea("public_key").notNull(),
  counter: bigint("counter", { mode: "number" }).notNull().default(0),
  transports: text("transports").array().notNull().default(sql`'{}'::text[]`),
  deviceName: text("device_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type Tag = typeof tags.$inferSelect;
export type InstallmentPlan = typeof installmentPlans.$inferSelect;
export type RecurringTemplate = typeof recurringTemplates.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type Passkey = typeof passkeys.$inferSelect;
