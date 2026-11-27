import { pgTable, text, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const gameDevicesTable = pgTable("game_devices", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  label: text("label").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("game_devices_user_device_unique").on(table.userId, table.id),
  index("game_devices_user_id_idx").on(table.userId),
]);

export const insertGameDeviceSchema = createInsertSchema(gameDevicesTable).omit({
  createdAt: true,
  lastSeenAt: true,
});
export type InsertGameDevice = z.infer<typeof insertGameDeviceSchema>;
export type GameDevice = typeof gameDevicesTable.$inferSelect;
