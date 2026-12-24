import { serveAccount } from "../../../lib/account-route";
export const GET = (request: Request) => serveAccount(request, "bookmarks");
export const POST = (request: Request) => serveAccount(request, "bookmarks");
