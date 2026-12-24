/**
 * Minimal GitHub Actions API client — lets the dashboard trigger a
 * scraper's workflow on demand ("Run now" in /settings) and show its most
 * recent run status, instead of only running on GitHub's own schedule.
 *
 * Needs a fine-grained GitHub personal access token, scoped to just this
 * repo with "Actions: Read and write" permission, set as the GH_ACTIONS_TOKEN
 * env var (Vercel project settings). Deliberately NOT reusing a broader
 * personal token — this token only needs to dispatch/read workflow runs on
 * one repo, so it should only be able to do that.
 */

const OWNER = process.env.GH_OWNER ?? "your-github-username";
const REPO = "signal-sourcing";
const BRANCH = "main";

function githubHeaders() {
  const token = process.env.GH_ACTIONS_TOKEN;
  if (!token) {
    throw new Error("GH_ACTIONS_TOKEN is not set");
  }
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

export async function triggerWorkflow(workflowFile: string) {
  const res = await fetch(
    `https://api.github.com/repos/${OWNER}/${REPO}/actions/workflows/${workflowFile}/dispatches`,
    {
      method: "POST",
      headers: { ...githubHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ ref: BRANCH }),
    }
  );

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub workflow dispatch failed (${res.status}): ${body}`);
  }
}

export type WorkflowRunStatus = {
  status: string; // "queued" | "in_progress" | "completed"
  conclusion: string | null; // "success" | "failure" | null while running
  createdAt: string;
  htmlUrl: string;
} | null;

export async function getLatestRun(workflowFile: string): Promise<WorkflowRunStatus> {
  // Read-only status display on page load — degrade to "unavailable"
  // rather than breaking the whole page if GH_ACTIONS_TOKEN isn't set yet
  // or GitHub's API has a hiccup. triggerWorkflow (a user-initiated write)
  // deliberately does NOT swallow errors the same way.
  try {
    const res = await fetch(
      `https://api.github.com/repos/${OWNER}/${REPO}/actions/workflows/${workflowFile}/runs?per_page=1`,
      { headers: githubHeaders(), cache: "no-store" }
    );

    if (!res.ok) return null;

    const data = await res.json();
    const run = data.workflow_runs?.[0];
    if (!run) return null;

    return {
      status: run.status,
      conclusion: run.conclusion,
      createdAt: run.created_at,
      htmlUrl: run.html_url,
    };
  } catch {
    return null;
  }
}
