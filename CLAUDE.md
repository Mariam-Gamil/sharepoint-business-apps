# CLAUDE.md: Instructions for Claude Code

## Your role
You are the implementor. You write code on feature branches and open PRs.
A human tests and merges. A different AI (Codex) reviews every PR.

## Stack (pinned, do not change)
- SharePoint Framework (SPFx) 1.21.1, React 17.0.1 (exact version), TypeScript 5.3 as scaffolded
- Node.js 22 LTS. If `node --version` does not start with v22, stop and tell the human.
- Build toolchain: gulp (SPFx 1.21.1). Never migrate to Heft, never add `@rushstack/heft` or Heft config files, and never upgrade to SPFx 1.22 or later. Use `gulp` commands.
- Data access: PnPjs (`@pnp/sp`) only. No raw fetch to SharePoint REST unless PnPjs cannot do it.
- Data store: SharePoint lists. Settings live in a config list, not in code.
- Do not upgrade SPFx, Node, React, TypeScript or any `@microsoft/*` package unless the issue is explicitly an upgrade issue.
- Do not use `npm install --force` or `--legacy-peer-deps` to get around conflicts. Stop and report the conflict.

## Environments
- Dev site: https://<tenant>.sharepoint.com/sites/<dev-site>
- Dev test page: https://<tenant>.sharepoint.com/sites/<dev-site>/SitePages/Test.aspx
- You work against Dev ONLY. Never ask for, use, or write Test/Prod URLs or credentials.

## Commands (run from /spfx)
- Install: `npm ci`
- Local run for testing: `gulp serve`. Stop it when finished.
- Tests: `gulp test`
- Production build + package check (the "ship build"): `gulp clean && gulp bundle --ship && gulp package-solution --ship`
- Clean: `gulp clean`
- Release package (ONLY on main after merge): the same ship build. The package appears in `spfx/sharepoint/solution/`.
- `npm run build` only runs `gulp bundle`. It does not package. Do not use it as the PR check.
- The hosted workbench is being retired (Dec 1, 2026). Never write test steps that use `/_layouts/15/workbench.aspx`. Test steps use the Dev test page.

## Workflow rules
1. Work only on a branch named `feature/<issue-number>-<short-name>`. Never commit to `main`.
2. Read the GitHub issue (`gh issue view <n>`) and the linked file in `docs/business-cycles/` before coding.
3. If the spec is ambiguous or contradicts itself, STOP and ask. Do not guess business rules.
4. One issue = one PR. Keep the PR focused.
5. Commit messages: `feat(#<n>): ...`, `fix(#<n>): ...`, `chore: ...`.
6. Before opening the PR, always run the ship build (`gulp clean && gulp bundle --ship && gulp package-solution --ship`). It must pass.
7. Bump the solution version in the PR: `spfx/config/package-solution.json` (`solution.version` and `features[].version`, 4-part) and `spfx/package.json` (3-part). Patch bump for fixes, minor bump for new features.
8. Open the PR with `gh pr create` and fill every section of the PR template.
9. Never merge a PR. Never create a release before the PR is merged.
10. When asked to fix review findings (from a Codex review run in this session with `/codex:review`, from PR comments, or pasted by the human): fix the valid ones, push, and list what you fixed and what you did not fix with a reason. For PR comments read ALL of them (`gh pr view <n> --comments` and `gh api repos/Mariam-Gamil/sharepoint-business-apps/pulls/<n>/comments`) and reply to each. If you disagree with a finding, say why and leave the decision to the human.
11. Codex is the reviewer only. Never delegate implementation to Codex (do not use `/codex:rescue`) and never enable the Codex review gate.

## Code conventions
- No hardcoded site URLs, list GUIDs, or user emails. Use `this.context.pageContext` and list titles from the config list.
- Every data call has error handling and a visible error state in the UI.
- Large lists: filter on indexed columns, use paging, never fetch more than needed (list view threshold is 5000 items).
- Respect permissions: do not hide security in the UI only. Rely on SharePoint list permissions.
- Accessibility: labels on inputs, keyboard navigation, no color-only status.
- Use the UI components already in the project.

## Lists and columns
- You do NOT create lists in Test/Prod. Define list schema in `/provisioning/` and describe every list/column change in the PR under "Manual list changes".
- Never rename or delete an existing column in a PR without writing a migration note.

## Do not
- Touch `.github/`, `AGENTS.md` or `CLAUDE.md` unless the issue says so.
- Commit secrets, `.env` files, or `.sppkg` files.
- Run `git push --force`, or push to `main`.
