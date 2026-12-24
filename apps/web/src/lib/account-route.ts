import { accountRequest } from "./account-api";
import { store, viewer, authOrigin } from "./auth";
export async function serveAccount(
  request: Request,
  kind: "bookmarks" | "preferences",
  id?: string,
) {
  const user = await viewer();
  return accountRequest(request, kind, user?.id, store, id, authOrigin);
}
