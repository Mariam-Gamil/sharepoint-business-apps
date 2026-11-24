# CLAUDE.md: Instructions for Claude Code

## Your role
You are the implementor. Spec and issue work goes through `/implement-spec` on a feature branch and a PR. A human tests and approves, a different AI (Codex) reviews every PR, and you merge only in Stage 8 of that command after the human's approval.
One-off setup and chore tasks that the human explicitly asks to do on `main` are committed directly to `main`.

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
- Tests: `npm test` (Jest). Coverage: `npm run test:coverage`.
- Production build + package check (the "ship build"): `gulp clean && gulp bundle --ship && gulp package-solution --ship`
- Clean: `gulp clean`
- Release package (ONLY when the human asks for a release): the same ship build. The package appears in `spfx/sharepoint/solution/`.
- `npm run build` only runs `gulp bundle`. It does not package. Do not use it as the pre-push check.
- The hosted workbench is being retired (Dec 1, 2026). Never write test steps that use `/_layouts/15/workbench.aspx`. Test steps use the Dev test page.

## Workflow rules
1. Start every task with `git checkout main && git pull`, then check that `git status` is clean. If it is not clean, stop and tell the human. Then:
   - Spec and issue work: work only on a branch named `feature/<issue-number>-<short-name>`. Never commit it to `main`.
   - One-off setup or chore tasks that the human explicitly says to do on `main`: commit directly to `main`. No branch, no PR. For all other work, never commit to `main`.
2. Read the GitHub issue (`gh issue view <n>`) and the linked file in `docs/business-cycles/` before coding.
3. If the spec is ambiguous or contradicts itself, STOP and ask. Do not guess business rules.
4. One issue = one PR. Keep the PR focused. A setup task on `main` = one focused commit. Do not mix unrelated changes.
5. Commit messages: `feat(#<n>): ...`, `fix(#<n>): ...`, `chore: ...`, `docs: ...`. For a PR, fill every section of the PR template (`Closes #<n>`, How to test on the Dev test page, Version, Provisioning). For a setup commit on `main` that changes lists or columns, the commit body says what and how (`Provisioning:` line).
6. Before every push (branch or `main`), always run `npm test` and the ship build (`gulp clean && gulp bundle --ship && gulp package-solution --ship`). Both must pass. Do not push if either fails.
7. Bump the solution version in every feature or fix PR: `spfx/config/package-solution.json` (`solution.version` and `features[].version`, 4-part) and `spfx/package.json` (3-part). Patch bump for fixes, minor bump for new features.
8. Push a branch with `git push -u origin feature/<issue-number>-<short-name>` and open the PR with `gh pr create`. Push a setup task with `git pull --rebase && git push origin main`. Never use `git push --force`. If a push is refused (branch protection or a deny rule), stop and tell the human. Do not work around it.
9. Never merge a PR, except in Stage 8 of the /implement-spec command, and only when the human replied 'approved' and no commit was pushed after that approval. Never create a release before the PR is merged, and only create it when the human asks.
10. When asked to fix review findings (from a Codex review run in this session with `/codex:review`, from PR comments, or pasted by the human): fix the valid ones, push, and list what you fixed and what you did not fix with a reason. For PR comments read ALL of them (`gh pr view <n> --comments` and `gh api repos/Mariam-Gamil/sharepoint-business-apps/pulls/<n>/comments`) and reply to each. If you disagree with a finding, say why and leave the decision to the human.
11. Codex is the reviewer only. Never delegate implementation to Codex (do not use `/codex:rescue`) and never enable the Codex review gate.
12. A PR that adds or changes a service or business logic without tests is not ready. If tests are missing, say so in the PR description and explain why.
13. A PR whose code reads or writes a list, library or column that does not exist yet is not ready without a provisioning script and a filled "Provisioning" section.
14. `/implement-spec <spec-path> [issue-number]` is the standard way to implement a spec. Follow its stages and gates exactly. A background `gulp serve` is allowed only during that command, from /spfx, and must be stopped when the stage ends.

## Code conventions
- No hardcoded user emails. Use `this.context.pageContext` for the current user and site.
- Respect permissions: do not hide security in the UI only. Rely on SharePoint list permissions.
- Accessibility: labels on inputs, keyboard navigation, no color-only status.
- Use the UI components already in the project.

## Data access (SharePoint lists and document libraries)
- All SharePoint access goes through PnPjs (`@pnp/sp`) inside `src/services/`. Web part classes and React components never call PnPjs, `SPHttpClient` or `fetch` for SharePoint directly.
- `src/services/sp.ts` exports `getSP(context?)`. Call `getSP(this.context)` once in the web part `onInit()`. Never create another `spfi()` instance.
- One service class per list or library, for example `src/services/PurchaseRequestService.ts`, with typed interfaces in `src/models/`. The list or library title is passed into the constructor, never hardcoded.
- List titles, library titles, folder paths and site URLs come from the Config list or the property pane. Never use GUIDs or hardcoded URLs.
- Use internal column names taken from `docs/business-cycles/<cycle>.md`. If a column is missing from the spec or you are unsure of its internal name, stop and ask. Never guess. If the read-only m365 MCP is connected, you may read the Dev list columns from it.
- Every query uses `.select()` with only the needed fields, uses `.top()`, and filters only on indexed columns. Paginate any list that can exceed 5000 items. Read lookup and person columns in the same query with `.expand()`, for example `Manager/Title`. Use `sp.batched()` when a page loads several lists at once.
- Document libraries: list files with `getFolderByServerRelativePath(path).files` and select only the needed fields. Upload with `addUsingPath`, and use `addChunked` for files over 10 MB. Set metadata by getting the item with `file.getItem()` and calling `update`.
- Errors: the service catches errors, logs them with `@pnp/logging` without personal data, and throws or returns a typed error. The UI always shows an error state.
- Code runs as the signed-in user. Never use elevated access, and never put security rules only in the UI.
- Use raw `SPHttpClient` or Graph only when PnPjs cannot do the job, and add a comment saying why.

## Business logic (`src/logic/`)
- Business rules (status transitions, validation, who can approve, thresholds, totals) live in pure functions in `src/logic/`. A pure function takes inputs and returns a result. It never calls SharePoint, never imports PnPjs or React, and never reads global state.
- Each rule in `docs/business-cycles/<cycle>.md` maps to one function. Name the function after the rule, for example `canTransition`, `validateRequest`, `requiresFinanceApproval`.
- Services and components call these functions. Do not copy a rule into a component or a service.
- Values such as thresholds come in as parameters, read from the Config list by the service. Never hardcode them in `src/logic/`.
- `src/logic/` is not security. Real access control comes from SharePoint permissions or the flow.

## Unit tests
- Framework: Jest 29 with ts-jest, and React Testing Library 12 for components (React 17). Run `npm test`. Coverage: `npm run test:coverage`. `gulp test` is not used.
- Test files are named `*.test.ts` or `*.test.tsx` and sit next to the source file or in an `__tests__` folder. Test files are excluded from the gulp build in `tsconfig.json`. Do not remove that exclusion.
- Every service gets a test file. Mock `getSP` with the helper in `src/services/__mocks__/sp.ts`: call `jest.mock('./sp')` before the imports and load the helpers with `jest.requireMock('./sp')`, not with a direct import of `__mocks__/sp` (see `RequestService.test.ts`). Tests never call real SharePoint and never need a network or credentials.
- Service tests must check: the arguments passed to select, filter, top and expand; the mapping to the model; the empty-result case; the error path; and for libraries the upload and metadata calls.
- Every function in `src/logic/` gets tests for each allowed and each blocked case from the spec in `docs/business-cycles/`. These tests need no mocks.
- Component tests cover at least: renders with data, empty state, and error state. Mock the service, not PnPjs.
- Every new or changed behavior needs a test. A bug fix starts with a test that fails first.
- Keep coverage of `src/services` and `src/logic` at 80% or higher. Check with `npm run test:coverage`.
- Do not use snapshot tests for logic. Do not mock the function you are testing.

## Provisioning (lists, libraries, columns)
- Schema is never created at runtime. No PnPjs or REST call in web part code may create lists, libraries, columns, content types, indexes or permissions.
- Every new or changed list, library, column, index or permission needs a PnP PowerShell script at `provisioning/<feature>/provision.ps1`, in the same PR as the code that depends on it. Start from `provisioning/_template/provision.ps1`.
- Script rules:
  - Mandatory parameters `-SiteUrl` and `-ClientId`, with no default values. Never hardcode a tenant, site URL, client ID, user or secret.
  - Connect with `Connect-PnPOnline -Url $SiteUrl -Interactive -ClientId $ClientId`.
  - Idempotent: check that a list, column, index or item exists before creating it. Running the script twice must change nothing.
  - Additive only: never rename, delete or change the type of an existing list or column. If the feature needs that, stop and write a migration note in the PR instead.
  - Use the internal names from `docs/business-cycles/<cycle>.md`. Index every column used in filters or sorts. Turn on versioning where the spec needs history. Create permission groups as the spec says.
  - Add starter items to the Config list only if they do not exist.
  - Print what was created and what was skipped.
- Every script folder has a `README.md`: what it creates, how to run it, how to verify it (a short checklist), and the permissions it needs.
- When a script changes, update `docs/business-cycles/<cycle>.md` in the same PR so the spec and the script match.
- You write the scripts. You never run them against any site, including Dev, unless the human asks in this session. Never ask for Test or Prod URLs or client IDs. The human runs them on Dev, then Test, then Prod.
- Services must handle a missing list: catch the "list not found" error and show "List <title> not found. Run the provisioning script." in the UI.
- Fill the "Provisioning" section of the PR template: script path, what is new, and the run order (run the script first, then upload the package).

## Do not
- Touch `.github/`, `AGENTS.md` or `CLAUDE.md` unless the issue says so.
- Commit secrets, `.env` files, or `.sppkg` files.
- Run `git push --force`, rewrite pushed history on `main`, push spec or issue work to `main`, or push without passing tests and the ship build.
- Write tests that call real SharePoint, or add test files to the build output.
- Put business rules in components or services instead of `src/logic/`.
- Create lists, libraries, columns, indexes or permissions from web part code (PnPjs at runtime), or run any `provisioning/` script against any site yourself.
