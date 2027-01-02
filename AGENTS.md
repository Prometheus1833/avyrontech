# AVYRON repository workflow

These rules apply to all work in this repository.

## Source of truth

- GitHub is the source of truth for code, history, reviews, and releases.
- Do not invoke the Lovable agent or use Lovable credits unless the user explicitly requests it for that task.
- Work directly from this repository and preserve unrelated user changes.
- Lovable Git sync tracks `main`. Changes appear in Lovable only after the reviewed task branch is merged into `main`.
- Do not edit the same files in Lovable while a GitHub task branch is open. If Lovable creates a commit, fetch and integrate it before continuing; never overwrite it with a force push.

## Branch and delivery workflow

- Never make planned changes directly on `main`.
- Create a dedicated branch for each task, preferably named `codex/<short-task-name>-YYYY-MM-DD`.
- Implement and validate changes locally, then commit and push the task branch.
- Open or update a pull request before merging into `main` unless the user explicitly requests a different workflow.
- Do not deploy, merge, or publish without explicit user authorization.
- Before requesting merge, update the task branch from the latest `main` and resolve conflicts on the task branch.

## Hosting and deployment

- As verified on 2026-12-27, the production domains use the `avyrontech` Worker and `dist` assets in the root `wrangler.jsonc`. Keep the Pages and standalone site builds compatible. The email Worker is separate.
- Task branches are for preview only. After an authorized merge, follow the Cloudflare Workers Builds check for the exact `main` commit. Verify the active deployment and public HTML before claiming success. Never race an automatic release with a manual one.
- Keep edge routing, static prerendering, API bindings, and Lovable static-preview compatibility intact.
- For this project, validate the static, Pages, and standalone Worker builds when relevant:
  - `npm run build`
  - `npm run build:pages`
  - `npm run build:worker`
- Never commit credentials, tokens, production secrets, or local environment files.

## Verification

- Run the relevant tests, type checks, lint checks, and production builds before pushing.
- Report any check that could not be run and the exact reason.
- Keep commits focused on the requested task.

## Continuity for Codex, Lovable, and other agents

- Start with `README.md`, `docs/PROJECT_CONTINUITY.md`, and `docs/PROJECT_GLOSSARY.md`. For animation, 3D, or motion work, also read `docs/VISUAL_TECHNIQUES.md` before editing.
- Treat dated PR inventories and integration states in documentation as handoff snapshots. Recheck GitHub, D1, provider access, and the live site before claiming that work is merged, connected, indexed, or deployed.
- Leave a reviewable handoff in the PR: base commit, affected surfaces, migrations, checks, preview evidence, external effects, unresolved blockers, and next action. Do not put credentials or private account data in documentation or memory.
- Internal dashboard tasks must preserve the logged-out public design unless the user explicitly requests a public visual change.


## AVYRON development access and account ownership

- Development chats may use all relevant tools and already-authorized resources available in the execution environment: GitHub, repository and shell, provider connectors and APIs, local computer use, Safari, previews, and testing tools. Do not restrict development to a marketing skill, a single browser, or a single connector. Existing cost and release approvals still apply.
- The conversation titled `AVY Studio` is a development chat. Its title does not redefine the existing AVY Studio feature in the internal platform. Treat that existing module and the changes requested in the conversation as separate concepts; establish their relationship from the user's specification and actual code before changing product behavior.
- The user's authenticated AVYRON accounts are in local Safari. Use the existing AVYRON Safari session for account dashboards when local computer use is available. The Codex in-app browser, Chrome, cloud browsers, and connectors have separate sessions; never assume they share Safari's account or access.
- Prefer a connected service tool when it supports the operation and its actual account, organization, and project match the AVYRON destination. Verify the destination before writes. An empty connector inventory or another organization's paused project does not establish that the AVYRON project is missing.
- If the connector points to the wrong organization, use the authorized AVYRON Safari route when available. If this execution environment cannot access local Safari, record that specific access blocker once and continue independent local work. Do not retry the same route without a relevant access change, switch accounts, reconnect services, copy cookies, or create replacement projects to bypass the mismatch.
- Keep AVYRON separate from Cutiuța Magică and its Opera profile. Follow the user's latest explicit account choice. Existing authentication does not expand authorization for publication, migrations, deployment, or paid features.

## Progress, waiting, and recovery

- For each external job, retain its run ID, head commit, last status, next eligible check time, and next action. Use a provider's wait or completion mechanism when available.
- Never repeatedly request the same CI status in immediate succession. After an unchanged result, wait at least 30 seconds; after a second unchanged result, use 60-second intervals or do independent work. Respect a longer provider retry interval. Keep the user informed during an explicitly requested watch.
- When no watch-to-completion was requested, checkpoint a still-pending job and report it as pending at the end of the work unit. When a watch was explicitly requested, keep waiting at bounded intervals; do not launch duplicate runs, new monitors, or new chats.
- An access denial, approval requirement, or unavailable local Mac is a blocker for that route. Record the cause and exact next action once. Resume that route only after a relevant new event; do not consume the turn with repeated connector discovery, refreshes, or identical reads.
- Preserve successful checks for the same commit. Repeat tests or builds only after relevant source changes, a specific failure, or new evidence that invalidates the previous result. Documentation-only instruction changes need review of their content and diff; do not rerun the application suite solely for these instructions.
- Resume a development task from its original specification, current PR, and implementation tracker. Load the references needed for the active implementation unit; retain the full requested development scope and continue independent work when one external dependency is blocked. Do not route a development conversation to a marketing workflow merely because of its title.

## Webmetry

Read docs/webmetry/README.md before work on the audit. Keep the Webmetry host isolated, previews offline from production accounts and checkout, legacy receipts redeemable on their original origin, and commercial access independent of new sales. Never enable external probes without connection-time address enforcement, or infer a license from an amount. Test with synthetic data, including two owners, replay, revocation, RO/EN and private exports. Update the implementation matrix with evidence and release gates. Preserve the read-only route, D1 operation reservations and fail-closed Cost Guard checks. Do not retry an uncertain provider call or store receipts, delegated sessions or OAuth credentials in browser storage. Test archived access and provider disconnection on each affected change.

For Webmetry delivery, test paid access with an account and with a guest receipt. Require a verified entitlement at redemption and export. Exercise link replay, refund and re-purchase. Keep simulated mail strictly inside the loopback harness and never log an access fragment. Keep the two localized landing pages and fourteen public guides separate from private reports in metadata, routing and sitemaps.

For the Webmetry preview, verify docs/webmetry/OPERATIONS.md and run webmetry-activation.test.ts with the Worker tests. Keep OAuth codes, test recipients and private mail links out of logs. Test revocation, provider failure during refresh and ambiguous mail acceptance. Record sandbox responses and inbox receipt separately from mocked checks. Never use live billing or email credentials for this preview.
