import { activePreferences } from "../../../../lib/auth";
import { serveDiscovery } from "../../../../lib/discovery";
export const GET = async (request: Request) =>
  serveDiscovery(request, undefined, await activePreferences());
