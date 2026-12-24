import { activePreferences } from "../../../../../../lib/auth";
import { serveDiscovery } from "../../../../../../lib/discovery";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ owner: string; repo: string }> },
) {
  const { owner, repo } = await params;
  return serveDiscovery(request, owner + "/" + repo, await activePreferences());
}
