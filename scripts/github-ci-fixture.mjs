// Controlled transport for the installed CLI only; never loaded by production.
globalThis.fetch = async (input, init) => {
  const url = new URL(input);
  if (url.origin !== "https://api.github.com")
    throw Error("Unexpected fixture request");
  if (
    process.env.EXPECT_AUTH === "1" &&
    new Headers(init.headers).get("authorization") !==
      "Bearer controlled-test-token"
  )
    return new Response(null, { status: 401 });
  const q = url.searchParams.get("q") ?? "";
  const language =
    /python/i.test(q) || url.pathname.includes("/python-demo")
      ? "Python"
      : "Rust";
  const full_name =
    language === "Python" || url.pathname.includes("/python-demo")
      ? "vercel/python-demo"
      : "vercel/next.js";
  const repo = {
    full_name,
    html_url: "https://github.com/" + full_name,
    private: false,
    language,
    topics: ["cybersecurity"],
  };
  const issue = {
    id: 103,
    number: 2,
    title: "Document setup steps",
    body: "Acceptance criteria: Explain setup with a short checklist and a clear example.",
    repository_url: "https://api.github.com/repos/" + full_name,
    html_url: repo.html_url + "/issues/2",
    state: "open",
    created_at: "2025-01-01T00:00:00Z",
    updated_at: "2025-01-02T00:00:00Z",
    comments: 0,
    assignee: null,
    labels: [{ name: "good first issue" }],
  };
  if (url.pathname === "/search/issues")
    return Response.json({ items: [issue], incomplete_results: false });
  if (url.pathname === "/search/repositories")
    return Response.json({ items: [repo], incomplete_results: false });
  if (url.pathname === `/repos/${full_name}/issues`)
    return Response.json([issue]);
  if (url.pathname === `/repos/${full_name}`) return Response.json(repo);
  return new Response(null, { status: 404 });
};
