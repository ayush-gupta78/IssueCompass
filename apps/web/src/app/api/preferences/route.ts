import { serveAccount } from "../../../lib/account-route";
export const GET = (request: Request) => serveAccount(request, "preferences");
export const PUT = (request: Request) => serveAccount(request, "preferences");
