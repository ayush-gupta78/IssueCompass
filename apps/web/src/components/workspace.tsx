"use client";
import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  CircleDot,
  Compass,
  FolderGit2,
  ListFilter,
  Search,
  Settings2,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Recommendation, RawRepository } from "@issuecompass/core";
import { Button } from "./ui/button";
const views = {
  discover: ["Discover", Compass],
  explore: ["Explore", ListFilter],
  repositories: ["Repositories", FolderGit2],
  bookmarks: ["Bookmarks", Bookmark],
  preferences: ["Preferences", Settings2],
  account: ["Account", UserRound],
} as const;
import { AccountArea, SaveIssue, type Account } from "./account";
import type { View } from "../lib/views";
const intros = {
  discover: "Find public GitHub issues with a clear path to contributing.",
  explore: "Narrow the search by language, topic, label, or difficulty.",
  repositories: "Inspect contribution opportunities in a GitHub repository.",
  bookmarks: "Keep track of the issues you want to revisit.",
  preferences: "Choose the languages and topics that matter to you.",
  account: "Manage your GitHub sign-in and session.",
};
type Query = Record<string, string | string[] | undefined>;
const one = (q: Query, k: string) => (typeof q[k] === "string" ? q[k] : "");
type Results = { rows: Recommendation[]; partial: boolean };
export function Workspace({
  view,
  query,
  account,
}: {
  view: View;
  query: Query;
  account: Account;
}) {
  const search = useRef<HTMLInputElement>(null);
  const hasSearch = ["discover", "explore", "repositories"].includes(view);
  const repo = one(query, "repo");
  const isRepo = view === "repositories";
  const validRepo = /^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(repo);
  const endpoint = isRepo
    ? "/api/repositories/" +
      repo.split("/").map(encodeURIComponent).join("/") +
      "/issues"
    : "/api/recommendations";
  const queryString = new URLSearchParams(
    Object.entries(query).flatMap(([k, v]) =>
      (k === "repo" && isRepo) || !v
        ? []
        : Array.isArray(v)
          ? v.map((x) => [k, x])
          : [[k, v]],
    ),
  ).toString();
  const href = endpoint + (queryString ? "?" + queryString : "");
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const [results, setResults] = useState<Results | null>(null),
    [failure, setFailure] = useState(""),
    [retry, setRetry] = useState(0),
    [meta, setMeta] = useState<RawRepository>();
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        !search.current ||
        e.defaultPrevented ||
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)))
      )
        return;
      if (
        e.key === "/" ||
        (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey))
      ) {
        e.preventDefault();
        search.current.focus();
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);
  useEffect(() => {
    if (!hasSearch || (isRepo && !validRepo)) return;
    const c = new AbortController();
    let active = true;
    const load = async () => {
      try {
        const response = await fetch(href, { signal: c.signal });
        const data = await response.json();
        if (!response.ok) {
          if (active) {
            const reset =
              typeof data.retryAt === "string" ? Date.parse(data.retryAt) : NaN;
            setRetryAt(Number.isFinite(reset) ? reset : null);
          }
          throw Error(
            typeof data.error === "string"
              ? data.error
              : "Could not load issues.",
          );
        }
        if (active) setResults(data);
      } catch (error) {
        if (active)
          setFailure(
            error instanceof Error ? error.message : "Could not load issues.",
          );
      }
    };
    void load();
    if (isRepo)
      void fetch(endpoint.slice(0, -7), { signal: c.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d) setMeta(d);
        })
        .catch(() => {});
    return () => {
      active = false;
      c.abort();
    };
  }, [endpoint, hasSearch, href, isRepo, retry, validRepo]);
  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="rail">
        <Link className="brand" href="/discover">
          <span className="mark">
            <svg
              aria-hidden="true"
              viewBox="0 0 40 40"
              width="23"
              height="23"
              fill="none"
            >
              <circle
                cx="20"
                cy="20"
                r="15"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path fill="currentColor" d="m27 12-4 11-10 5 4-11z" />
            </svg>
          </span>
          <span>
            IssueCompass<small>Open-source workspace</small>
          </span>
        </Link>
        <nav aria-label="Workspace">
          <span className="nav-caption">WORKSPACE</span>
          {(Object.keys(views) as View[]).map((k) => {
            const [label, Icon] = views[k];
            return (
              <Link
                key={k}
                href={"/" + k}
                aria-current={view === k ? "page" : undefined}
                className="nav-link"
              >
                <Icon size={16} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="rail-foot">
          <span className="status-dot" /> GitHub public data
        </div>
      </aside>
      <div className="work">
        <header className="top">
          <span>
            Workspace <span className="slash">/</span> <b>{views[view][0]}</b>
          </span>
          <Link className="account-link" href="/account">
            <UserRound size={15} /> Account
          </Link>
        </header>
        <main id="main" tabIndex={-1} className="main">
          <div className="intro">
            <div className="eyebrow">
              <CircleDot size={13} />{" "}
              {hasSearch ? "ISSUE DISCOVERY" : "YOUR WORKSPACE"}
            </div>
            <h1>{views[view][0]}</h1>
            <p>{intros[view]}</p>
          </div>
          {hasSearch ? (
            <>
              <form method="get" action={"/" + view} className="search-form">
                <div className="search-line">
                  <div className="search-input">
                    <Search size={17} />
                    <input
                      aria-label={
                        isRepo ? "GitHub repository" : "Search issues"
                      }
                      name={isRepo ? "repo" : "q"}
                      ref={search}
                      placeholder={
                        isRepo
                          ? "owner/repository"
                          : "Search issue titles and descriptions"
                      }
                      defaultValue={isRepo ? repo : one(query, "q")}
                      maxLength={isRepo ? 140 : 100}
                    />
                    <kbd>/</kbd>
                  </div>
                  <Button type="submit">
                    {isRepo ? "Open repository" : "Search"}{" "}
                    <ArrowRight size={15} />
                  </Button>
                </div>
                <div className="filters">
                  <label>
                    Language
                    <input
                      name="language"
                      defaultValue={one(query, "language")}
                      placeholder="Any language"
                    />
                  </label>
                  <label>
                    Topic
                    <input
                      name="topic"
                      defaultValue={one(query, "topic")}
                      placeholder="Any topic"
                    />
                  </label>
                  <label>
                    Label
                    <input
                      name="label"
                      defaultValue={one(query, "label")}
                      placeholder="Any label"
                    />
                  </label>
                  <label>
                    Difficulty
                    <select name="level" defaultValue={one(query, "level")}>
                      <option value="">Any level</option>
                      {["beginner", "intermediate", "advanced", "unknown"].map(
                        (x) => (
                          <option key={x}>{x}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Sort
                    <select
                      name="sort"
                      defaultValue={one(query, "sort") || "rank"}
                    >
                      <option value="rank">Recommended</option>
                      <option value="recent">Last updated</option>
                      <option value="suitability">Suitability</option>
                    </select>
                  </label>
                  <Link className="reset" href={"/" + view}>
                    Clear
                  </Link>
                </div>
              </form>
              {meta && (
                <section className="repo-summary">
                  <a href={meta.html_url} target="_blank" rel="noreferrer">
                    {meta.full_name} <ArrowUpRight size={14} />
                  </a>
                  <p>{meta.description}</p>
                  <div>
                    {meta.language || "Language not listed"} ·{" "}
                    {meta.stargazers_count?.toLocaleString() ?? "—"} stars ·{" "}
                    {meta.topics.join(", ") || "No topics"}
                  </div>
                </section>
              )}
              <section className="results" aria-label="Issue results">
                <div className="results-head">
                  <div>
                    <h2>{isRepo ? "Open issues" : "Recommended issues"}</h2>
                    <p>
                      {results
                        ? `${results.rows.length} in this batch`
                        : "Ranked from public GitHub metadata"}
                    </p>
                  </div>
                  {results && results.rows.length > 0 && (
                    <div className="exports">
                      <ArrowDownToLine size={15} />
                      {["json", "csv"].map((x) => (
                        <a
                          key={x}
                          href={
                            href + (queryString ? "&" : "?") + "format=" + x
                          }
                        >
                          {x.toUpperCase()}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
                {isRepo && !validRepo ? (
                  <div className="state">
                    <FolderGit2 size={23} />
                    <h3>
                      {repo
                        ? "Use the owner/repository format"
                        : "Open a repository"}
                    </h3>
                    <p>Enter a public repository such as vercel/next.js.</p>
                  </div>
                ) : failure ? (
                  <div className="state" role="alert">
                    <h3>Could not load issues</h3>
                    <p>{failure}</p>
                    {retryAt && (
                      <p>
                        Quota resets at{" "}
                        <time dateTime={new Date(retryAt).toISOString()}>
                          {new Date(retryAt).toLocaleTimeString([], {
                            hour: "numeric",
                            minute: "2-digit",
                            timeZoneName: "short",
                          })}
                        </time>
                        .
                      </p>
                    )}
                    <Button
                      variant="outline"
                      onClick={() => {
                        setFailure("");
                        setResults(null);
                        setRetry((n) => n + 1);
                      }}
                    >
                      Retry
                    </Button>
                  </div>
                ) : !results ? (
                  <div className="state" role="status">
                    <span className="loader" aria-hidden="true" /> Loading
                    GitHub issues…
                  </div>
                ) : (
                  <>
                    {results.partial && (
                      <p role="status" className="partial">
                        This batch is partial. GitHub or request limits
                        prevented a wider search.
                      </p>
                    )}
                    {results.rows.length ? (
                      <div className="issue-list">
                        {results.rows.map((r) => (
                          <IssueRow
                            key={r.issue.id}
                            row={r}
                            signedIn={account.signedIn}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="state">
                        <Search size={23} />
                        <h3>No matching issues</h3>
                        <p>
                          Try removing a filter or searching for a broader
                          phrase.
                        </p>
                      </div>
                    )}
                  </>
                )}
              </section>
            </>
          ) : (
            <AccountArea view={view} account={account} />
          )}
        </main>
      </div>
    </div>
  );
}
function IssueRow({
  row: r,
  signedIn,
}: {
  row: Recommendation;
  signedIn: boolean;
}) {
  return (
    <details className="issue">
      <summary>
        <span className="issue-icon">
          <CircleDot size={16} />
        </span>
        <span className="issue-main">
          <strong>{r.issue.title}</strong>
          <span className="issue-meta">
            <span>
              {r.issue.repository} #{r.issue.number}
            </span>
            <span>{r.issue.language ?? "—"}</span>
            {r.issue.labels.slice(0, 2).map((l, i) => (
              <span className="tag" key={`${l}-${i}`}>
                {l}
              </span>
            ))}
          </span>
        </span>
        <span className="classification">{r.difficulty}</span>
        <span className="score">
          <b>{r.suitability}</b>
          <small>{r.fit === null ? "suitability" : `Fit ${r.fit}`}</small>
        </span>
        <ChevronDown size={15} className="disclosure" />
      </summary>
      <div className="evidence">
        <p>
          <strong>{r.confidence} confidence</strong> · {r.difficultyExplanation}
        </p>
        <p>
          Updated{" "}
          <time dateTime={r.issue.updatedAt}>
            {r.issue.updatedAt.slice(0, 10)}
          </time>
        </p>
        {r.issue.labels.length > 0 && (
          <p>Labels: {r.issue.labels.join(", ")}</p>
        )}
        <ul>
          {r.evidence.map((e) => (
            <li key={e.rule}>
              {e.explanation}{" "}
              <span>
                {e.points > 0 ? "+" : ""}
                {e.points}
              </span>
            </li>
          ))}
        </ul>
        <a target="_blank" rel="noreferrer" href={r.issue.url}>
          Open on GitHub <ArrowUpRight size={14} />
        </a>
        {signedIn && <SaveIssue row={r} />}
      </div>
    </details>
  );
}
