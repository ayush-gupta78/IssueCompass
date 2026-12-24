import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import {
  accountStore,
  database,
  openDatabase,
  schema,
} from "@issuecompass/database";

import { readAuthConfig } from "./config";
const config = readAuthConfig(process.env);
if (config.status === "invalid")
  console.warn(
    "Invalid or incomplete authentication configuration: " +
      config.fields.join(", "),
  );
export const authOrigin = config.status === "ready" ? config.origin : undefined;
const db =
  config.status === "ready"
    ? database(openDatabase(config.value.DATABASE_URL))
    : undefined;
export const store = db ? accountStore(db) : undefined;
function configure() {
  if (!db || config.status !== "ready") return undefined;
  const adapter = DrizzleAdapter(db, {
    usersTable: schema.users,
    accountsTable: schema.accounts,
    sessionsTable: schema.sessions,
    verificationTokensTable: schema.verificationTokens,
  });
  const link = adapter.linkAccount;
  return NextAuth({
    secret: config.value.AUTH_SECRET,
    adapter: {
      ...adapter,
      async linkAccount({ userId, type, provider, providerAccountId }) {
        if (!link) throw Error("Account adapter unavailable");
        await link({ userId, type, provider, providerAccountId });
      },
    },
    session: { strategy: "database" },
    providers: [
      GitHub({
        clientId: config.value.AUTH_GITHUB_ID,
        clientSecret: config.value.AUTH_GITHUB_SECRET,
        authorization: { params: { scope: "read:user user:email" } },
      }),
    ],
    callbacks: {
      session({ session, user }) {
        return { ...session, user: { ...session.user, id: user.id } };
      },
    },
    logger: {
      error() {
        console.error("Authentication request failed.");
      },
      warn() {
        console.warn("Authentication warning.");
      },
      debug() {},
    },
  });
}
export const authentication = configure();
export const authEnabled = Boolean(authentication);
export async function viewer() {
  try {
    return (await authentication?.auth())?.user ?? null;
  } catch {
    return null;
  }
}
export async function activePreferences() {
  const user = await viewer();
  if (!user?.id || !store) return undefined;
  try {
    return (await store.getPreferences(user.id)) ?? undefined;
  } catch {
    return undefined;
  }
}
