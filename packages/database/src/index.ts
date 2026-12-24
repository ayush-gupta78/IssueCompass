import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, desc, eq } from "drizzle-orm";
import * as schema from "./schema.js";
export { schema };
export function openDatabase(connectionString: string) {
  return new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10_000,
  });
}
export function database(pool: Pool) {
  return drizzle(pool, { schema });
}
export function accountStore(db: ReturnType<typeof database>) {
  return {
    listBookmarks: (userId: string) =>
      db
        .select({
          id: schema.bookmarks.id,
          issueId: schema.bookmarks.issueId,
          url: schema.bookmarks.url,
          title: schema.bookmarks.title,
          repository: schema.bookmarks.repository,
          snapshot: schema.bookmarks.snapshot,
          createdAt: schema.bookmarks.createdAt,
        })
        .from(schema.bookmarks)
        .where(eq(schema.bookmarks.userId, userId))
        .orderBy(desc(schema.bookmarks.createdAt))
        .limit(100),
    async addBookmark(
      userId: string,
      input: Omit<
        typeof schema.bookmarks.$inferInsert,
        "userId" | "id" | "createdAt"
      >,
    ) {
      const [row] = await db
        .insert(schema.bookmarks)
        .values({ ...input, userId })
        .onConflictDoUpdate({
          target: [schema.bookmarks.userId, schema.bookmarks.issueId],
          set: {
            title: input.title,
            url: input.url,
            repository: input.repository,
            snapshot: input.snapshot,
          },
        })
        .returning({ id: schema.bookmarks.id });
      return row;
    },
    async removeBookmark(userId: string, id: string) {
      const rows = await db
        .delete(schema.bookmarks)
        .where(
          and(eq(schema.bookmarks.id, id), eq(schema.bookmarks.userId, userId)),
        )
        .returning({ id: schema.bookmarks.id });
      return rows.length > 0;
    },
    async getPreferences(userId: string) {
      const [row] = await db
        .select({
          languages: schema.preferences.languages,
          interests: schema.preferences.interests,
          experience: schema.preferences.experience,
          unassignedOnly: schema.preferences.unassignedOnly,
        })
        .from(schema.preferences)
        .where(eq(schema.preferences.userId, userId));
      return row ?? null;
    },
    async savePreferences(
      userId: string,
      prefs: Omit<typeof schema.preferences.$inferInsert, "userId">,
    ) {
      await db
        .insert(schema.preferences)
        .values({ ...prefs, userId })
        .onConflictDoUpdate({ target: schema.preferences.userId, set: prefs });
      return this.getPreferences(userId);
    },
  };
}
