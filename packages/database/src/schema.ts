import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
export const users = pgTable("users", {
  id: uuid().defaultRandom().primaryKey(),
  name: text(),
  email: text().unique(),
  emailVerified: timestamp({ mode: "date", withTimezone: true }),
  image: text(),
});
export const accounts = pgTable(
  "accounts",
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text().notNull().$type<"oauth" | "oidc" | "email" | "webauthn">(),
    provider: text().notNull(),
    providerAccountId: text().notNull(),
    access_token: text(),
    refresh_token: text(),
    expires_at: integer(),
    token_type: text(),
    scope: text(),
    id_token: text(),
    session_state: text(),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);
export const sessions = pgTable("sessions", {
  sessionToken: text().primaryKey(),
  userId: uuid()
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp({ mode: "date", withTimezone: true }).notNull(),
});
export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text().notNull(),
    token: text().notNull(),
    expires: timestamp({ mode: "date", withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);
export interface Snapshot {
  labels: string[];
  language: string | null;
  difficulty: "beginner" | "intermediate" | "advanced" | "unknown";
  suitability: number;
}
export const bookmarks = pgTable(
  "bookmarks",
  {
    id: uuid().defaultRandom().primaryKey(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    issueId: bigint({ mode: "number" }).notNull(),
    url: text().notNull(),
    title: text().notNull(),
    repository: text().notNull(),
    snapshot: jsonb().notNull().$type<Snapshot>(),
    createdAt: timestamp({ mode: "date", withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [unique().on(t.userId, t.issueId)],
);
export const preferences = pgTable("preferences", {
  userId: uuid()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  languages: text().array().notNull(),
  interests: text().array().notNull(),
  experience: text()
    .notNull()
    .$type<"beginner" | "intermediate" | "advanced" | "unspecified">(),
  unassignedOnly: boolean().notNull().default(false),
});
