# CI/CD Flaky Test & Failure Log Triage Analyzer — Project & Workflow Handoff

This document summarizes the **sample test repository** and the **SNS Workbench (n8n-style) AI Triage Workflow** so any developer or AI agent taking over can understand the architecture, conventions, and gotchas immediately.

---

## 1. Repository Overview

- **GitHub Repo:** `Prem-RS-IHuB/SAMPLE-PROJECT-FOR-CI-CD-PIPELINE-TESTING`
- **Runtime:** Node.js `>=20.0.0` (zero external dependencies, uses built-in `node --test` and `node:assert/strict`)
- **CI Workflow:** [`.github/workflows/ci.yml`](.github/workflows/ci.yml)
  - Triggers on `push` and `pull_request` targeting `main` or `master`.
  - Runs `npm test` (`node --test`) on `ubuntu-latest` with Node `22`.
- **Branch Protection (`main`):**
  - Configured via GitHub **Rulesets** (`Require status checks to pass` → `test`, empty bypass list) so PRs cannot be merged while CI fails.

### Files on `main`
- `package.json` — Defines `"test": "node --test"`.
- `src/calculator.js` — Clean `add(a, b)` and `divide(a, b)` helpers.
- `test/app.test.js` — Passing baseline unit tests (`2/2` pass).
- `.github/workflows/ci.yml` — GitHub Actions workflow.
- `README.md` — Quick-start instructions.

---

## 2. Demo / Test Branches (Multi-Commit PR Scenarios)

Each test branch contains **3 realistic commits** from `main` with neutral commit messages (so the AI must inspect logs and changed files rather than guessing from commit titles):

| Branch | Failure Type | Commit History (`main..branch`) | Root Cause |
| :--- | :--- | :--- | :--- |
| `test/bug-math` | `bug` | 1. `docs: update project overview` (`README.md`)<br>2. `refactor: adjust add helper logic` (`src/calculator.js`)<br>3. `chore: add formatting helper` (`src/formatter.js`) | Commit 2 changes `add()` to `return a - b;`, failing `adds two numbers correctly` (`-1 !== 5`). |
| `test/env-config` | `env` | 1. `feat: add remote config client` (`src/calculator.js`)<br>2. `test: add config integration check` (`test/app.test.js`)<br>3. `docs: document local setup` (`README.md`) | `fetchConfig()` throws `ECONNREFUSED` when `API_SECRET_KEY` is unset in CI. |
| `test/flaky-cache` | `flaky` | 1. `feat: add cache warm-up module` (`src/cache.js`)<br>2. `test: verify cache warm-up latency` (`test/app.test.js`)<br>3. `docs: add cache notes to README` (`README.md`) | `warmUpCache()` fails ~50% of the time with `TimeoutError: async cache warm-up exceeded 30ms threshold`. |

---

## 3. SNS Workbench Workflow Architecture

### Step 1: Trigger & Failure Filter
1. **Webhook Trigger:** Listens for GitHub `workflow_run` events (`application/json`).
   - GitHub sends 3 events per run: `requested`, `in_progress`, and `completed`.
2. **IF Condition (`Check if the Condition failed`):**
   - `body.action` **is equal to** `completed`
   - **AND** `body.workflow_run.conclusion` **is equal to** `failure`

### Step 2: Parallel Data Collection
On the `TRUE` branch, two paths run in parallel:

#### Path A — Plain-Text Log Extraction & Error Filtering
1. **`Get Job ID` (HTTP `GET`):** `{{ workflow_run.jobs_url }}`
2. **`Get Logs` (HTTP `GET`):** `https://api.github.com/repos/{full_name}/actions/jobs/{job_id}/logs`
   - *Why `/jobs/{job_id}/logs` instead of `/runs/{run_id}/logs`?* The run-level endpoint returns a Base64-encoded `.zip`, whereas the job-level endpoint returns **plain text** directly.
3. **`Trim and Filter logs` (JS Code Node):**
   - Slices text between `"Run npm test"` and `"Post job cleanup."`.
   - Strips ISO timestamps and ANSI color codes.
   - Extracts only `not ok` TAP blocks and error lines (`##[error]`, `Error:`, `AssertionError`, `ECONNREFUSED`, `TimeoutError`), with a 40-line fallback.

#### Path B — Per-Commit Author & Changed Files
1. **`Get PR Commits` (HTTP `GET`):** `https://api.github.com/repos/{full_name}/pulls/{pr_number}/commits`
2. **`Split Commits` (JS Code Node):** Caps to the last 10 commits and outputs 1 item per commit (`sha`, `author`, `message`).
3. **`Get Commit Files` (HTTP `GET`):** `https://api.github.com/repos/{full_name}/commits/{sha}` (auto-executes once per commit item; no Loop node required).
4. **`Format Commit History` (JS Code Node — *Run Once for All Items*):** Combines all commits into `{ commitHistory: [{ sha, author, message, files }] }`, keeping only `status: filename` and dropping `patch` diffs to minimize LLM tokens.

### Step 3: AI Triage & On-Demand Git Diff Loop (`AI Agent` — `openai/gpt-oss-120b`)
`Merge Data` combines Path A (`errorLog`) and Path B (`commitHistory`) and passes them with PR metadata (`repository.full_name`, `pull_requests[0].number`, `head_branch`, `triggering_actor.login`) to `AI Agent`.

Outputs strict JSON:
```json
{
  "completed": true,
  "requested_sha": "sha or null",
  "requested_file": "path or null",
  "category": "bug" | "env" | "flaky",
  "confidence": 0.0,
  "failing_test": "name of the failing test or step",
  "suspect_commit": "7-char sha or null",
  "suspect_author": "GitHub username or null",
  "summary": "1-2 sentence explanation of the root cause",
  "notify_target": "commit_author" | "devops" | "auto_retry",
  "recommended_action": "short actionable next step"
}
```

#### Conditional Diff Inspection (`Check if it is a Completed Response`)
An **IF** node checks whether `completed` **is true**:
- **`TRUE`:** Proceeds to Step 4 (Action Routing).
- **`FALSE` (multiple commits touched the failing file / AI needs code context):**
  1. **`Get Commit Details` (HTTP `GET`):** `https://api.github.com/repos/{full_name}/commits/{requested_sha}`
  2. **`Filter the Git Diff` (JS Code Node — *Run Once for All Items*):** Matches `requested_file` in `commit.files` (exact match → suffix match → single-file fallback) and extracts `{ sha, author, filename, status, patch }` (capped at `120` lines / `4000` chars).
  3. Loops back into `AI Agent` so it can finalize the diagnosis with `completed: true`.

### Step 4: Action Routing (`Switch` on `output.category`)
1. **`bug`** → **HTTP `POST`** to `/repos/{full_name}/issues/{pr_number}/comments` posting the diagnosis and tagging `@suspect_author` + `suspect_commit`.
2. **`env`** → **Gmail (`Alert Devops Team`)** sends an HTML triage alert to DevOps with branch, failing step, summary, and GitHub Actions run link (+ optional PR notice).
3. **`flaky`** → **IF Guard (`run_attempt == 1`):**
   - **`TRUE` (Attempt 1):** **HTTP `POST`** to `/repos/{full_name}/actions/runs/{run_id}/rerun-failed-jobs` (empty body) + PR comment noting auto-retry.
   - **`FALSE` (Attempt >= 2):** Escalates persistent failure (prevents infinite retry loops).

---

## 4. Credentials & Platform Gotchas

- **GitHub Fine-Grained PAT Permissions:**
  - `Issues`: **Read and write** (for `/issues/{number}/comments`)
  - `Pull requests`: **Read and write** (for `/pulls/{number}/files` & `/commits`)
  - `Actions`: **Read and write** (for job logs & `rerun-failed-jobs`)
  - `Metadata`: **Read-only**
- **SNS Workbench HTTP URL Validation:** Always type `https://api.github.com/repos/` as literal text at the start of the URL box before dragging expression pills, or the validator will reject the URL as invalid.
- **Webhook Test vs. Live Mode:** GitHub's `/webhook-test/...` listener stops after the first request (`requested`). Use **Deploy Live** (`/webhook/...`) for real runs, or use GitHub **Settings → Webhooks → Recent Deliveries → Redeliver** on a `completed` payload when testing in the editor.

---

## 5. Planned Behind-the-Scenes Triage UI

Instead of presenting raw SNS Workbench nodes, a companion split-screen web app will visualize each failed run in real time via `HTTP POST` milestone events pushed from the workflow (over WebSocket/SSE) into a **scroll-wheel stacked card deck**:

- **Left Pane:** GitHub PR view showing the failing check, commits, and the final AI comment.
- **Right Pane (Scroll-Wheel Card Stack):**
  1. **Failed Run Received** — Repo, PR, branch, and actor from `workflow_run`.
  2. **Parallel Evidence (Side-by-Side):**
     - *Error Log:* Raw log transitioning smoothly to highlight/filter down to the key error lines.
     - *PR Commits:* Collapsible commit bars that expand to show changed files.
  3. **AI Agent & Optional Diff Loop:** Clickable input data on the left, thinking animation in the center, and highlighted output fields on the right (plus an extra sub-card if `completed: false` triggers `Get Commit Details` → `Filter the Git Diff`).
  4. **Final Action:** Displays the posted PR comment (`bug`), DevOps alert (`env`), or `rerun-failed-jobs` / escalation (`flaky`).
