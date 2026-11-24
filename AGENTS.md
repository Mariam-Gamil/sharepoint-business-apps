# AGENTS.md: Instructions for Codex

## Context
This repository is a SharePoint Framework (SPFx) 1.21.1 solution (React 17.0.1, gulp toolchain, Node 22 LTS). Business data lives in SharePoint lists. Specs are in `docs/business-cycles/`.

Workflow: spec and issue work is done by Claude Code with `/implement-spec` on a `feature/<issue-number>-<short-name>` branch and a PR. You review the branch against `main` (`/codex:review --base main`). The PR description is the change description: it follows `.github/pull_request_template.md` (`Closes #<n>`, How to test on the Dev test page, Version, Provisioning). One-off setup and chore tasks that the human explicitly asks for are committed directly to `main`; when you review one of those, use the commit message as the description. Flag spec or issue work committed directly to `main`.

## Code Review Rules

### Security and permissions
- Flag secrets or tokens in code, hardcoded user data, and data shown to users who should not see it.
- Flag unsafe HTML (`dangerouslySetInnerHTML`, unescaped user input).
- Flag security enforced only in the UI. Access control must come from SharePoint permissions or the flow.

### Data access and performance
- Flag queries on large lists without indexed filters or paging (the list view threshold is 5000 items).
- Flag N+1 query patterns, missing `select`/`top`, and unbounded loops.

### Data access layer
- Flag any PnPjs, `SPHttpClient` or `fetch` call to SharePoint outside `src/services/`, including calls inside web part classes and React components.
- Flag any new `spfi()` instance. The only one allowed is in `src/services/sp.ts`.
- Flag queries without `.select()` and `.top()`, filters on columns the spec does not list as indexed, lookup or person columns read with a second request instead of `.expand()`, and lists that may exceed 5000 items without paging.
- Flag hardcoded list titles, library titles, folder paths, GUIDs or site URLs. They must come from the Config list or the property pane.
- Flag column names that are not the internal names in `docs/business-cycles/`.

### Business logic
- Flag business rules (status transitions, validation, approval permissions, thresholds, totals) written inside components or services instead of `src/logic/`.
- Flag functions in `src/logic/` that import PnPjs, React or SharePoint types, or that read global state. They must be pure.
- Flag hardcoded thresholds in `src/logic/`. They must arrive as parameters.

### Unit tests
- Flag a new or changed service or `src/logic/` function without a test, and bug fixes without a regression test.
- Flag tests that call the network or real SharePoint, snapshot tests used for logic, and tests that mock the function being tested.
- Flag test files that are not excluded from the gulp build in `tsconfig.json`, and `npm test` or the ship build failing.

### Correctness against the spec
- Compare the code with the issue linked in the PR (`Closes #<n>`) and `docs/business-cycles/*.md`: statuses, roles, transitions, validation rules.
- Flag any behavior that contradicts the spec, and any rule in the spec that the code does not implement.

### Error handling
- Flag unhandled promise rejections, swallowed errors, and data calls with no visible error state in the UI.

### Schema safety
- Flag renamed or deleted columns and changed column types.
- Flag changes in `provisioning/` or in list usage without a filled "Provisioning" section in the PR description.
- Flag a renamed or deleted column without a migration note in the PR description.

### Provisioning
- Flag code that reads or writes a list, library or column that is not created by a script in `provisioning/`, and a PR with such code but no filled "Provisioning" section.
- Flag a "Provisioning" section that does not match the scripts changed in the PR (script path, what is new, run order).
- Flag any runtime schema creation from web part code (creating lists, columns, content types, indexes or permissions with PnPjs or REST).
- Flag provisioning scripts that: are not idempotent (create without checking for existence); rename, delete or retype an existing list or column (`Remove-PnPList`, `Remove-PnPField`, changing a type, changing an internal name); hardcode a tenant, site URL, client ID, user or secret; have default values for `-SiteUrl` or `-ClientId`; lack an index on a column the code filters or sorts on; or differ from the columns and internal names in `docs/business-cycles/`.
- Flag a changed script without a matching update to the spec in `docs/business-cycles/`.
- Flag a provisioning script folder without a `README.md`.

### Hardcoded environment values
- Flag site URLs, list GUIDs, tenant names, and environment-specific IDs in code.

### Release hygiene and toolchain
- Flag a feature or fix PR without a version bump in `spfx/config/package-solution.json` and `spfx/package.json`, or a bump that does not match the Version section of the PR description.
- Flag a PR whose description is missing `Closes #<n>`, How to test steps for the Dev test page, the Version section or the Provisioning section.
- Flag any committed `.sppkg` or build output.
- Flag changes to `package-solution.json` that alter permissions or deployment scope without the issue asking for it.
- Flag any change to SPFx, Node, React, or `@microsoft/*` package versions unless the issue is an upgrade issue.
- Flag any use of Heft (`@rushstack/heft`, `heft` commands, Heft config files) or of the hosted workbench in code or docs. This project uses gulp and SPFx 1.21.1.

### Accessibility (flag only when a user could be blocked)
- Inputs without labels, interactive elements not reachable by keyboard, status shown by color only.

## Output format
- Start with a one-line verdict.
- List findings with file and line, the problem, and a suggested fix.
