import { z } from "zod";
const optional = (value: string | undefined) => value?.trim() || undefined;
const publicOrigin = z.url().refine((str) => {
  const u = URL.parse(str);
  if (!u) return false;
  return (
    (u.protocol === "https:" ||
      (u.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname))) &&
    !u.username &&
    !u.password &&
    u.pathname === "/" &&
    !u.search &&
    !u.hash
  );
});
const schema = z.object({
  DATABASE_URL: z
    .url()
    .refine((s) =>
      ["postgresql:", "postgres:"].includes(URL.parse(s)?.protocol ?? ""),
    ),
  AUTH_URL: publicOrigin,
  AUTH_SECRET: z.string().min(32),
  AUTH_GITHUB_ID: z.string().min(1),
  AUTH_GITHUB_SECRET: z.string().min(1),
});
export function readAuthConfig(env: NodeJS.ProcessEnv) {
  const raw = {
    DATABASE_URL: optional(env.DATABASE_URL),
    AUTH_URL: optional(env.AUTH_URL),
    AUTH_SECRET: optional(env.AUTH_SECRET),
    AUTH_GITHUB_ID: optional(env.AUTH_GITHUB_ID),
    AUTH_GITHUB_SECRET: optional(env.AUTH_GITHUB_SECRET),
  };
  if (!Object.values(raw).some(Boolean)) return { status: "disabled" } as const;
  const parsed = schema.safeParse(raw);
  return parsed.success
    ? ({
        status: "ready",
        value: parsed.data,
        origin: new URL(parsed.data.AUTH_URL).origin,
      } as const)
    : ({
        status: "invalid",
        fields: [...new Set(parsed.error.issues.map((i) => String(i.path[0])))],
      } as const);
}
