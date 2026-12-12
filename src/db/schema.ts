import { boolean, index, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import type { AccountSettings, IdentityKind } from "@/lib/account/model";
import type { EvidenceReport } from "@/lib/evidence";
import type { OfficialLinks, PackState } from "@/lib/kits/model";
import type { Product } from "@/lib/payments/products";
import type { AlertKind, ListingResult } from "@/lib/watchdog/model";

// A kit is one lead wallet's takeover case for one token: the report frozen when
// the kit started, the official links, and the memo that anchors it on Solana.
export const kits = pgTable(
  "kits",
  {
    id: text("id").primaryKey(),
    mint: text("mint").notNull(),
    leadWallet: text("lead_wallet").notNull(),
    status: text("status").$type<"draft" | "recorded">().notNull().default("draft"),
    officialLinks: jsonb("official_links").$type<OfficialLinks>().notNull(),
    description: text("description").notNull().default(""),
    context: text("context").notNull().default(""),
    report: jsonb("report").$type<EvidenceReport>().notNull(),
    pack: jsonb("pack").$type<PackState>().notNull().default({ announcementUrl: null, platforms: {} }),
    packSha256: text("pack_sha256"),
    memo: text("memo"),
    anchorSignature: text("anchor_signature"),
    anchorChain: text("anchor_chain"),
    recordedAt: timestamp("recorded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("kits_mint_idx").on(t.mint), uniqueIndex("kits_lead_mint_idx").on(t.leadWallet, t.mint)],
);

// The kit's frozen holder list (one per kit); endorsements are weighted by
// balances in it. Its sha256 matches the snapshot in the kit's evidence report.
export const snapshots = pgTable("snapshots", {
  kitId: text("kit_id")
    .primaryKey()
    .references(() => kits.id, { onDelete: "cascade" }),
  sha256: text("sha256").notNull(),
  holderCount: integer("holder_count").notNull(),
  truncated: boolean("truncated").notNull(),
  decimals: integer("decimals").notNull(),
  supplyRaw: text("supply_raw"),
  takenAt: timestamp("taken_at", { withTimezone: true }).notNull(),
  csv: text("csv").notNull(),
});

// A holder's signed message supporting the kit's official links.
export const endorsements = pgTable(
  "endorsements",
  {
    kitId: text("kit_id")
      .notNull()
      .references(() => kits.id, { onDelete: "cascade" }),
    wallet: text("wallet").notNull(),
    message: text("message").notNull(),
    signature: text("signature").notNull(),
    amountRaw: numeric("amount_raw").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.kitId, t.wallet] })],
);

// A Lithos account. Sign-in identities (wallet today; Google and email later)
// point at it, so one person can sign in several ways to the same account.
export const accounts = pgTable("accounts", {
  id: text("id").primaryKey(),
  // Rows made before a setting existed lack its key; readSettings fills defaults.
  settings: jsonb("settings").$type<Partial<AccountSettings>>().notNull().default({ defaultBuySol: null }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const identities = pgTable(
  "identities",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    kind: text("kind").$type<IdentityKind>().notNull(),
    value: text("value").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.kind, t.value] }), index("identities_account_idx").on(t.accountId)],
);

// Tokens an account watches.
export const watchlist = pgTable(
  "watchlist",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    mint: text("mint").notNull(),
    symbol: text("symbol"),
    name: text("name"),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.accountId, t.mint] })],
);

// Wallets an account follows (whales), with an optional label.
export const follows = pgTable(
  "follows",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    wallet: text("wallet").notNull(),
    label: text("label"),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.accountId, t.wallet] })],
);

// Checked Buys made through Lithos, confirmed on-chain before they're saved.
export const buys = pgTable(
  "buys",
  {
    signature: text("signature").primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    mint: text("mint").notNull(),
    symbol: text("symbol"),
    sol: numeric("sol").notNull(),
    outAmount: numeric("out_amount").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("buys_account_idx").on(t.accountId, t.at)],
);

// USDC payments for a kit, confirmed on-chain before they're saved. The
// signature is the key, so one transaction can't pay twice.
export const payments = pgTable(
  "payments",
  {
    signature: text("signature").primaryKey(),
    kitId: text("kit_id")
      .notNull()
      .references(() => kits.id, { onDelete: "cascade" }),
    product: text("product").$type<Product>().notNull(),
    payer: text("payer").notNull(),
    amountRaw: numeric("amount_raw").notNull(),
    chain: text("chain").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payments_kit_idx").on(t.kitId)],
);

// A kit's Watchdog: when it runs until, where to send alerts, and what each
// listing site showed at the last check.
export const watchdogs = pgTable("watchdogs", {
  kitId: text("kit_id")
    .primaryKey()
    .references(() => kits.id, { onDelete: "cascade" }),
  activeUntil: timestamp("active_until", { withTimezone: true }),
  email: text("email"),
  telegramChatId: text("telegram_chat_id"),
  results: jsonb("results").$type<ListingResult[]>().notNull().default([]),
  // Lookalike tokens already reported, so each is reported once.
  seenLookalikes: jsonb("seen_lookalikes").$type<string[]>().notNull().default([]),
  lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// What Watchdog found: shown on the dashboard and sent by email and Telegram.
export const watchdogAlerts = pgTable(
  "watchdog_alerts",
  {
    id: text("id").primaryKey(),
    kitId: text("kit_id")
      .notNull()
      .references(() => kits.id, { onDelete: "cascade" }),
    kind: text("kind").$type<AlertKind>().notNull(),
    title: text("title").notNull(),
    detail: text("detail").notNull(),
    url: text("url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (t) => [index("watchdog_alerts_kit_idx").on(t.kitId, t.createdAt)],
);

// Scan pass payments: each one lets its wallet check up to 10 tokens at once
// until active_until (30 days, added on top of any time still left).
export const scanPasses = pgTable(
  "scan_passes",
  {
    signature: text("signature").primaryKey(),
    wallet: text("wallet").notNull(),
    amountRaw: numeric("amount_raw").notNull(),
    chain: text("chain").notNull(),
    activeUntil: timestamp("active_until", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("scan_passes_wallet_idx").on(t.wallet)],
);
