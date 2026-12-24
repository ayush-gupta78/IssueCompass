"use server";
import { authentication } from "./auth";
export async function signInAction() {
  if (authentication)
    await authentication.signIn("github", { redirectTo: "/account" });
}
export async function signOutAction() {
  if (authentication) await authentication.signOut({ redirectTo: "/account" });
}
