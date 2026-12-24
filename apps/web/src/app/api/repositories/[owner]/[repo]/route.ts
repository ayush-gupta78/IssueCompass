import { github, repoName, upstreamError } from "../../../../../lib/discovery";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ owner: string; repo: string }> },
) {
  const { owner, repo } = await params;
  const name = repoName.safeParse(owner + "/" + repo);
  if (!name.success)
    return Response.json(
      { error: "Expected owner/repository." },
      { status: 400 },
    );
  try {
    return Response.json(await github.repositoryInfo(name.data));
  } catch (error) {
    return upstreamError(error);
  }
}
