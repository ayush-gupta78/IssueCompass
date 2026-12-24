import { serveAccount } from "../../../../lib/account-route";
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return serveAccount(request, "bookmarks", (await params).id);
}
