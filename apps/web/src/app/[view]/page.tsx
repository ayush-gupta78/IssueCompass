import { authEnabled, viewer } from "../../lib/auth";
import { notFound } from "next/navigation";
import { Workspace } from "../../components/workspace";
import { isView } from "../../lib/views";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ view: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { view } = await params;
  if (!isView(view)) notFound();
  const query = await searchParams;
  const user = await viewer();
  return (
    <Workspace
      key={view + JSON.stringify(query)}
      view={view}
      query={query}
      account={{
        enabled: authEnabled,
        signedIn: Boolean(user?.id),
        name: user?.name ?? null,
      }}
    />
  );
}
