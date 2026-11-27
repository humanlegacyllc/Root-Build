import { pgTable, text, integer, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const gameSavesTable = pgTable("game_saves", {
  userId: text("user_id").primaryKey(),
  save: jsonb("save").notNull().$type<Record<string, unknown>>(),
  revision: integer("revision").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertGameSaveSchema = createInsertSchema(gameSavesTable).omit({
  updatedAt: true,
});
export type InsertGameSave = z.infer<typeof insertGameSaveSchema>;
export type GameSaveRecord = typeof gameSavesTable.$inferSelect;
