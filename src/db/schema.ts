import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  pgEnum,
  index,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const userRoleEnum = pgEnum("user_role", ["user", "admin"]);

export const senderStatusEnum = pgEnum("sender_status", [
  "unregistered",
  "submitted",
  "solapi_pending",
  "approved",
  "rejected",
]);

export const senderDocumentKindEnum = pgEnum("sender_document_kind", [
  "통신사실증명원",
  "기타",
]);

export const creditTxTypeEnum = pgEnum("credit_tx_type", [
  "grant",
  "deduct",
  "charge",
  "refund",
]);

export const messageTypeEnum = pgEnum("message_type", ["SMS", "LMS", "MMS"]);

export const messageStatusEnum = pgEnum("message_status", [
  "pending",
  "sending",
  "sent",
  "scheduled",
  "failed",
  "canceled",
]);

export const recipientStatusEnum = pgEnum("recipient_status", [
  "pending",
  "sent",
  "delivered",
  "failed",
]);

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: userRoleEnum("role").notNull().default("user"),
  freeCreditsGranted: boolean("free_credits_granted").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const senderNumbers = pgTable(
  "sender_numbers",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    number: text("number").notNull(),
    status: senderStatusEnum("status").notNull().default("submitted"),
    rejectReason: text("reject_reason"),
    adminMemo: text("admin_memo"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("sender_numbers_user_id_idx").on(t.userId)]
);

export const senderStatusLogs = pgTable("sender_status_logs", {
  id: serial("id").primaryKey(),
  senderNumberId: integer("sender_number_id")
    .notNull()
    .references(() => senderNumbers.id, { onDelete: "cascade" }),
  fromStatus: senderStatusEnum("from_status"),
  toStatus: senderStatusEnum("to_status").notNull(),
  adminId: integer("admin_id").references(() => users.id),
  memo: text("memo"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const senderDocuments = pgTable("sender_documents", {
  id: serial("id").primaryKey(),
  senderNumberId: integer("sender_number_id")
    .notNull()
    .references(() => senderNumbers.id, { onDelete: "cascade" }),
  kind: senderDocumentKindEnum("kind").notNull(),
  fileUrl: text("file_url").notNull(),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const creditAccounts = pgTable("credit_accounts", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  balance: integer("balance").notNull().default(0),
});

export const creditTransactions = pgTable(
  "credit_transactions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: creditTxTypeEnum("type").notNull(),
    amount: integer("amount").notNull(), // 양수=증가, 음수=차감
    ref: text("ref"), // messageId 등 참조
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("credit_tx_user_id_idx").on(t.userId)]
);

export const messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    senderNumberId: integer("sender_number_id").references(
      () => senderNumbers.id
    ),
    type: messageTypeEnum("type").notNull(),
    title: text("title"),
    body: text("body").notNull(),
    isAd: boolean("is_ad").notNull().default(false),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    status: messageStatusEnum("status").notNull().default("pending"),
    recipientCount: integer("recipient_count").notNull().default(0),
    successCount: integer("success_count").notNull().default(0),
    failCount: integer("fail_count").notNull().default(0),
    creditUsed: integer("credit_used").notNull().default(0),
    solapiGroupId: text("solapi_group_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("messages_user_id_idx").on(t.userId)]
);

export const messageRecipients = pgTable(
  "message_recipients",
  {
    id: serial("id").primaryKey(),
    messageId: integer("message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    name: text("name"),
    phone: text("phone").notNull(),
    resolvedBody: text("resolved_body").notNull(),
    status: recipientStatusEnum("status").notNull().default("pending"),
    solapiMessageId: text("solapi_message_id"),
  },
  (t) => [index("message_recipients_message_id_idx").on(t.messageId)]
);

// ---------------------------------------------------------------------------
// Inferred types
// ---------------------------------------------------------------------------

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type SenderNumber = typeof senderNumbers.$inferSelect;
export type CreditAccount = typeof creditAccounts.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type MessageRecipient = typeof messageRecipients.$inferSelect;
