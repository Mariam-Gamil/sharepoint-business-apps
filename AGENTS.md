# AGENTS.md: Instructions for Codex

## Context
This repository is a SharePoint Framework (SPFx) 1.21.1 solution (React 17.0.1, gulp toolchain, Node 22 LTS). Business data lives in SharePoint lists. Specs are in `docs/business-cycles/`.

Workflow: Claude Code commits directly to `main`. There are no feature branches or PRs. You review commits on `main` (the latest commit or a given commit range). The commit message is the change description: its body holds `Closes #<n>`, `How to test:`, `Version: <old> -> <new>`, `Manual list changes:` and `Provisioning:`.

## Code Review Rules

### Security and permissions
- Flag secrets or tokens in code, hardcoded user data, and data shown to users who should not see it.
- Flag unsafe HTML (`dangerouslySetInnerHTML`, unescaped user input).
- Flag security enforced only in the UI. Access control must come from SharePoint permissions or the flow.

### Data access and performance
- Flag queries on large lists without indexed filters or paging (the list view threshold is 5000 items).
- Flag N+1 query patterns, missing `select`/`top`, and unbounded loops.

### Correctness against the spec
- Compare the code with the issue named in the commit message (`#<n>`) and `docs/business-cycles/*.md`: statuses, roles, transitions, validation rules.
- Flag any behavior that contradicts the spec, and any rule in the spec that the code does not implement.

### Error handling
- Flag unhandled promise rejections, swallowed errors, and data calls with no visible error state in the UI.

### Schema safety
- Flag renamed or deleted columns and changed column types.
- Flag changes in `/provisioning/` without a matching "Manual list changes:" section in the commit body.
- Flag a renamed or deleted column without a migration note in the commit body.

### Provisioning
- Flag code that reads or writes a list, library or column that is not created by a script in `provisioning/<feature>/provision.ps1` already on `main` or in the same commit.
- Flag a feature or fix commit whose body has no `Provisioning:` line, or whose `Provisioning:` line does not match the scripts changed in the commit (script path, what is new, run order).
- Flag any web part, component or service code that creates lists, libraries, columns, content types, indexes or permissions at runtime.
- Flag provisioning scripts that hardcode a tenant, site URL, client ID, user or secret; that give `-SiteUrl` or `-ClientId` a default value; that are not idempotent (create without checking first); or that rename, delete or change the type of an existing list or column.
- Flag a provisioning script folder without a `README.md`, and a script change without a matching update to `docs/business-cycles/<cycle>.md`.

### Hardcoded environment values
- Flag site URLs, list GUIDs, tenant names, and environment-specific IDs in code.

### Release hygiene and toolchain
- Flag a feature or fix commit without a version bump in `spfx/config/package-solution.json` and `spfx/package.json`, or a bump that does not match `Version:` in the commit body.
- Flag a feature or fix commit whose body is missing `Closes #<n>`, `How to test:` or `Manual list changes:`.
- Flag any committed `.sppkg` or build output.
- Flag changes to `package-solution.json` that alter permissions or deployment scope without the issue asking for it.
- Flag any change to SPFx, Node, React, or `@microsoft/*` package versions unless the issue is an upgrade issue.
- Flag any use of Heft (`@rushstack/heft`, `heft` commands, Heft config files) or of the hosted workbench in code or docs. This project uses gulp and SPFx 1.21.1.

### Accessibility (flag only when a user could be blocked)
- Inputs without labels, interactive elements not reachable by keyboard, status shown by color only.

## Output format
- Start with a one-line verdict.
- List findings with file and line, the problem, and a suggested fix.
