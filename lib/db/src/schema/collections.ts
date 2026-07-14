import { pgTable, text, serial, boolean, integer, timestamp, unique } from "drizzle-orm/pg-core";

export const collectionsTable = pgTable("collections", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  clerkId: text("clerk_id").notNull(),
  isPublic: boolean("is_public").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const collectionPromptsTable = pgTable("collection_prompts", {
  id: integer("id").generatedAlwaysAsIdentity().primaryKey(),
  collectionId: integer("collection_id").notNull(),
  promptId: integer("prompt_id").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [unique().on(t.collectionId, t.promptId)]);

export type Collection = typeof collectionsTable.$inferSelect;
export type CollectionPrompt = typeof collectionPromptsTable.$inferSelect;
