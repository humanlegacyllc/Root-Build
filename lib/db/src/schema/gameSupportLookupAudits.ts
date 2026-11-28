import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { index, pgEnum, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const gameSupportLookupOutcomeEnum = pgEnum("game_support_lookup_outcome", [
  "success",
  "denied",
]);

export const gameSupportLookupAuditsTable = pgTable("game_support_lookup_audits", {
  id: serial("id").primaryKey(),
  staffUserId: text("staff_user_id").notNull(),
  targetUserId: text("target_user_id").notNull(),
  outcome: gameSupportLookupOutcomeEnum("outcome").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("game_support_lookup_audits_staff_user_id_idx").on(table.staffUserId),
  index("game_support_lookup_audits_target_user_id_idx").on(table.targetUserId),
]);

export const insertGameSupportLookupAuditSchema = createInsertSchema(gameSupportLookupAuditsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertGameSupportLookupAudit = z.infer<typeof insertGameSupportLookupAuditSchema>;
export type GameSupportLookupAudit = typeof gameSupportLookupAuditsTable.$inferSelect;
