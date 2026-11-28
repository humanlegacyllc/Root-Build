import { pgTable, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const gameAccountsTable = pgTable("game_accounts", {
  userId: text("user_id").primaryKey(),
  stripeCustomerId: text("stripe_customer_id").unique(),
  trialCompleted: boolean("trial_completed").notNull().default(false),
  optionalAnalyticsEnabled: boolean("optional_analytics_enabled"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertGameAccountSchema = createInsertSchema(gameAccountsTable).omit({
  createdAt: true,
  updatedAt: true,
});
export type InsertGameAccount = z.infer<typeof insertGameAccountSchema>;
export type GameAccount = typeof gameAccountsTable.$inferSelect;
