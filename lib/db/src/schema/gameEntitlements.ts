import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const gameEntitlementsTable = pgTable("game_entitlements", {
  userId: text("user_id").primaryKey(),
  checkoutSessionId: text("checkout_session_id").notNull().unique(),
  paymentIntentId: text("payment_intent_id"),
  stripeCustomerId: text("stripe_customer_id"),
  purchasedAt: timestamp("purchased_at", { withTimezone: true }).notNull().defaultNow(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  revocationReason: text("revocation_reason"),
});

export const insertGameEntitlementSchema = createInsertSchema(gameEntitlementsTable).omit({
  purchasedAt: true,
});
export type InsertGameEntitlement = z.infer<typeof insertGameEntitlementSchema>;
export type GameEntitlement = typeof gameEntitlementsTable.$inferSelect;
