"use client";
import Link from "next/link";
import { Bookmark, UserRound, ArrowUpRight } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { Recommendation } from "@issuecompass/core";
import { signInAction, signOutAction } from "../lib/actions";
import type { View } from "../lib/views";
import { Button } from "./ui/button";
export type Account = {
  enabled: boolean;
  signedIn: boolean;
  name: string | null;
};
type Saved = {
  id: string;
  repository: string;
  title: string;
  url: string;
  snapshot: { difficulty: string; suitability: number };
};
type Prefs = {
  languages: string[];
  interests: string[];
  experience: string;
  unassignedOnly: boolean;
};
const initial: Prefs = {
  languages: [],
  interests: [],
  experience: "unspecified",
  unassignedOnly: false,
};
async function call(path: string, init?: RequestInit): Promise<unknown> {
  const r = await fetch(path, init);
  if (!r.ok)
    throw Error(
      r.status === 401
        ? "Sign in to continue."
        : "The request could not be completed.",
    );
  return r.status === 204 ? null : r.json();
}
const jsonInit = (method: string, data: unknown) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});
export function AccountArea({
  view,
  account,
}: {
  view: View;
  account: Account;
}) {
  const [saved, setSaved] = useState<Saved[]>([]),
    [pref, setPref] = useState<Prefs>(initial),
    [loading, setLoading] = useState(account.signedIn && view !== "account"),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!account.signedIn || view === "account") return;
    const c = new AbortController();
    const load = async () => {
      try {
        const value = await call("/api/" + view, { signal: c.signal });
        if (c.signal.aborted) return;
        if (view === "bookmarks") setSaved(value as Saved[]);
        else setPref((value as Prefs | null) ?? initial);
      } catch {
        if (!c.signal.aborted) setStatus("Could not load " + view + ".");
      } finally {
        if (!c.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => c.abort();
  }, [view, account.signedIn]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const split = (key: string) =>
      String(fields.get(key) ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    setBusy(true);
    setStatus("");
    try {
      await call(
        "/api/preferences",
        jsonInit("PUT", {
          languages: split("languages"),
          interests: split("interests"),
          experience: fields.get("experience"),
          unassignedOnly: fields.has("unassigned"),
        }),
      );
      setStatus("Preferences saved.");
    } catch {
      setStatus("Could not save preferences. Check input and retry.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    setBusy(true);
    setStatus("");
    try {
      await call("/api/bookmarks/" + encodeURIComponent(id), {
        method: "DELETE",
      });
      setSaved((rows) => rows.filter((row) => row.id !== id));
      setStatus("Bookmark removed.");
    } catch {
      setStatus("Could not remove bookmark.");
    } finally {
      setBusy(false);
    }
  }
  if (view === "account" || !account.signedIn)
    return (
      <section className="results">
        <div className="state">
          <UserRound size={23} />
          <h3>
            {account.signedIn
              ? "Signed in as " + (account.name ?? "GitHub user")
              : view === "account"
                ? "You are signed out"
                : "Sign in to continue"}
          </h3>
          <p>
            {account.signedIn
              ? "Your bookmarks and preferences are synced."
              : account.enabled
                ? "Connect GitHub to sync bookmarks and preferences."
                : "GitHub sign-in is not configured for this instance."}
          </p>
          {view === "account" && account.enabled ? (
            <form action={account.signedIn ? signOutAction : signInAction}>
              <Button
                type="submit"
                variant={account.signedIn ? "outline" : "default"}
              >
                {account.signedIn ? "Sign out" : "Sign in with GitHub"}
              </Button>
            </form>
          ) : (
            view !== "account" && (
              <Button asChild variant="outline">
                <Link href="/account">Go to account</Link>
              </Button>
            )
          )}
        </div>
      </section>
    );
  if (loading)
    return (
      <section className="results">
        <div className="state" role="status">
          Loading {view}…
        </div>
      </section>
    );
  if (view === "preferences")
    return (
      <section className="results">
        <form className="settings" onSubmit={save}>
          <label>
            Preferred languages
            <input
              name="languages"
              defaultValue={pref.languages.join(", ")}
              placeholder="Rust, TypeScript"
              maxLength={500}
            />
          </label>
          <label>
            Interests
            <input
              name="interests"
              defaultValue={pref.interests.join(", ")}
              placeholder="Accessibility, tooling"
              maxLength={500}
            />
          </label>
          <label>
            Experience
            <select name="experience" defaultValue={pref.experience}>
              {["unspecified", "beginner", "intermediate", "advanced"].map(
                (e) => (
                  <option key={e}>{e}</option>
                ),
              )}
            </select>
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              name="unassigned"
              defaultChecked={pref.unassignedOnly}
            />{" "}
            Show only unassigned issues
          </label>
          <Button disabled={busy}>Save preferences</Button>
          <p role="status">{status}</p>
        </form>
      </section>
    );
  return (
    <section className="results">
      {saved.length ? (
        <ul className="saved-list">
          {saved.map((row) => (
            <li key={row.id}>
              <div>
                <a href={row.url} target="_blank" rel="noreferrer">
                  {row.title} <ArrowUpRight size={13} />
                </a>
                <p>
                  {row.repository} · {row.snapshot.difficulty} · Suitability{" "}
                  {row.snapshot.suitability}
                </p>
              </div>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => void remove(row.id)}
                aria-label={"Remove bookmark: " + row.title}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="state">
          <Bookmark size={23} />
          <h3>No bookmarks yet</h3>
          <p>Save an issue from its recommendation details.</p>
        </div>
      )}
      <p role="status" className="save-status">
        {status}
      </p>
    </section>
  );
}
export function SaveIssue({ row }: { row: Recommendation }) {
  const [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const i = row.issue;
  async function save() {
    setBusy(true);
    try {
      await call(
        "/api/bookmarks",
        jsonInit("POST", {
          issueId: i.id,
          title: i.title,
          url: i.url,
          repository: i.repository,
          snapshot: {
            labels: i.labels.slice(0, 30),
            language: i.language,
            difficulty: row.difficulty,
            suitability: row.suitability,
          },
        }),
      );
      setStatus("Bookmarked.");
    } catch {
      setStatus("Could not save bookmark.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <span className="save-issue">
      <Button variant="outline" disabled={busy} onClick={() => void save()}>
        <Bookmark size={14} /> Bookmark
      </Button>{" "}
      <span role="status">{status}</span>
    </span>
  );
}
