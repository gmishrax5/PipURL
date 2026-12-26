import { index, integer, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

// Registered user accounts
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 80 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// Shortened URL records (userId is nullable for anonymous links)
export const shortUrls = pgTable(
  'short_urls',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fullUrl: text('full_url').notNull(),
    shortCode: varchar('short_code', { length: 30 }).notNull().unique(),
    clicks: integer('clicks').notNull().default(0),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('short_urls_user_created_idx').on(table.userId, table.createdAt.desc()),
    index('short_urls_user_clicks_idx').on(
      table.userId,
      table.clicks.desc(),
      table.createdAt.desc()
    ),
  ]
);

export type UserRow = typeof users.$inferSelect;
export type ShortUrlRow = typeof shortUrls.$inferSelect;
