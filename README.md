# CI/CD Flaky Test & Failure Log Triage — Sample Repo

A minimal, zero-dependency Node.js project for testing an **n8n CI/CD Triage Workflow** using real **GitHub Pull Requests** against `main`.

## Branches Included

- `main`: Clean, passing baseline.
- `fix/math-update`: Introduces a real code regression in `src/calculator.js` (`a - b` instead of `a + b`).
- `feat/config-sync`: Introduces a test requiring `API_SECRET_KEY` (simulating a missing CI secret / `ECONNREFUSED` environment failure).
- `feat/async-cache`: Adds a timing-sensitive async test that fails ~60% of the time (simulating a flaky test).

## Setup & Testing

Cache warm-up runs asynchronously during test verification.

### 1. Push `main` and all demo branches to GitHub
```bash
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main fix/math-update feat/config-sync feat/async-cache
```

### 2. Connect GitHub Webhook to n8n
1. Go to your repo **Settings → Webhooks → Add webhook**.
2. Set **Payload URL** to your n8n Webhook URL and **Content type** to `application/json`.
3. Select **Let me select individual events** → check **Workflow runs** (`workflow_run`).

### 3. Open Pull Requests to Trigger CI
Open a PR on GitHub (or via `gh pr create`) from each branch into `main`:
- `fix/math-update` → `main` (Code Bug)
- `feat/config-sync` → `main` (Environment Issue)
- `feat/async-cache` → `main` (Flaky Test)

Each PR automatically triggers `CI Test Suite` on `pull_request` and sends the `workflow_run` payload (including `pull_requests[0].number` and `triggering_actor.login`) to n8n.
