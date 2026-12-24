export const viewNames = [
  "discover",
  "explore",
  "repositories",
  "bookmarks",
  "preferences",
  "account",
] as const;
export type View = (typeof viewNames)[number];
export function isView(view: string): view is View {
  return viewNames.some((v) => v === view);
}
