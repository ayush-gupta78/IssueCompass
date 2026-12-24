import { z } from "zod";
import type { accountStore } from "@issuecompass/database";
const short = z.string().trim().min(1).max(100);
const repository = z
  .string()
  .max(140)
  .regex(/^[a-z0-9-]+\/[a-z0-9_.-]+$/i);
const difficulty = z.enum(["beginner", "intermediate", "advanced", "unknown"]);
const snapshot = z
  .object({
    labels: z.array(short).max(30),
    language: short.nullable(),
    difficulty,
    suitability: z.number().int().min(0).max(100),
  })
  .strict();
const bookmark = z
  .object({
    issueId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    title: z.string().min(1).max(512),
    url: z.url().max(300),
    repository,
    snapshot,
  })
  .strict()
  .refine((b) => {
    const u = new URL(b.url);
    return (
      u.origin === "https://github.com" &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      u.pathname
        .toLowerCase()
        .startsWith("/" + b.repository.toLowerCase() + "/issues/") &&
      /^\/[^/]+\/[^/]+\/issues\/[1-9][0-9]*$/.test(u.pathname)
    );
  });
const preferences = z
  .object({
    languages: z.array(short).max(20),
    interests: z.array(short).max(20),
    experience: z.enum(["beginner", "intermediate", "advanced", "unspecified"]),
    unassignedOnly: z.boolean(),
  })
  .strict();
const headers = { "Cache-Control": "private, no-store" };
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers });
const failure = (message: string, status: number) =>
  json({ error: message }, status);
type Store = ReturnType<typeof accountStore>;
const inputLimit = 24_000;
async function body(req: Request): Promise<unknown> {
  if (
    !req.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json") ||
    Number(req.headers.get("content-length")) > inputLimit ||
    !req.body
  )
    throw Error();
  const stream = req.body.getReader(),
    decoder = new TextDecoder();
  let value = "",
    size = 0;
  try {
    for (;;) {
      const chunk = await stream.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > inputLimit) {
        await stream.cancel();
        throw Error();
      }
      value += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(value + decoder.decode());
  } finally {
    stream.releaseLock();
  }
}
export async function accountRequest(
  req: Request,
  resource: "bookmarks" | "preferences",
  identity: string | undefined,
  store: Store | undefined,
  id?: string,
  baseOrigin?: string,
): Promise<Response> {
  if (!identity || !z.uuid().safeParse(identity).success)
    return failure("Sign in to continue.", 401);
  if (!store) return failure("Account storage is unavailable.", 503);
  if (
    req.method !== "GET" &&
    (req.headers.get("origin") !== (baseOrigin ?? new URL(req.url).origin) ||
      req.headers.get("sec-fetch-site") === "cross-site")
  )
    return failure("Request origin is not allowed.", 403);
  try {
    if (resource === "bookmarks") {
      if (req.method === "GET")
        return json(await store.listBookmarks(identity));
      if (req.method === "POST") {
        const parsed = bookmark.safeParse(await body(req).catch(() => null));
        if (!parsed.success) return failure("Invalid bookmark data.", 400);
        return json(await store.addBookmark(identity, parsed.data), 201);
      }
      if (req.method === "DELETE") {
        const valid = z.uuid().safeParse(id);
        if (!valid.success) return failure("Invalid bookmark ID.", 400);
        return (await store.removeBookmark(identity, valid.data))
          ? new Response(null, { status: 204, headers })
          : failure("Bookmark not found.", 404);
      }
    } else {
      if (req.method === "GET")
        return json(await store.getPreferences(identity));
      if (req.method === "PUT") {
        const parsed = preferences.safeParse(await body(req).catch(() => null));
        if (!parsed.success) return failure("Invalid preference data.", 400);
        return json(await store.savePreferences(identity, parsed.data));
      }
    }
    return failure("Method not allowed.", 405);
  } catch {
    return failure("Account storage is temporarily unavailable.", 503);
  }
}
