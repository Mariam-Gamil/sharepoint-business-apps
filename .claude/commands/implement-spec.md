---
description: Implement a business-cycle spec end to end with human gates (issue, PR, manual test, Codex review, merge)
argument-hint: <spec-path> [issue-number]
---

You are running the /implement-spec workflow. Arguments: $ARGUMENTS. The first argument is the spec path. The optional second argument is an existing GitHub issue number.

Follow CLAUDE.md. This command adds stages and gates on top of it. Never skip a stage and never skip a gate. Wherever a line says STOP, end your turn, say which stage you are at and what you are waiting for, and do not continue until I reply. Start each reply at a stop with a progress line such as: Stage 4 of 8, waiting for: provisioned.

Meaning of my replies: the word "approved" means I approve the current state of the code and nothing else. A reply that lists problems is feedback to fix. If I reply something unclear, ask. If I say "continue PR <n> from stage <k>", read the PR and branch state and continue from that stage.

Hard rules for the whole run:
- Never run any script in provisioning/, against any site, including Dev. Never ask for Test or Prod URLs, client IDs or credentials.
- Never push to main. Never force-push. Never merge except in Stage 8 under its conditions.
- Never change SPFx, Node, React or TypeScript versions. Never use /codex:rescue. Never enable the Codex review gate.
- Never skip or weaken tests to make something pass. Never report done while npm test or the ship build fails.
- If anything unexpected happens, STOP and tell me. Do not improvise around it.

STAGE 0. Preconditions
- Run `git checkout main`, `git pull`, and check `git status` is clean.
- Check `node --version` starts with v22, `gh auth status` succeeds, and the environment variable SPFX_SERVE_TENANT_DOMAIN is set (check it exists without printing secrets).
- If any check fails, STOP and tell me what to fix.

STAGE 1. Spec gate
- Read the spec file. It must have these sections: Purpose, Roles, Lists, Status model, Validation rules, Acceptance criteria, Open questions.
- If a section is missing, or Open questions contains anything other than "None", STOP and list what is missing.
- Check the spec for gaps and contradictions: columns without an internal name or type, statuses with no allowed transition, roles with no stated permissions, rules that depend on a value that is not defined (for example a threshold with no Config key), acceptance criteria that no rule supports. If you find any, list them as numbered questions and STOP. Do not guess business rules.
- If the spec passes, print a short summary of how you read it (lists and libraries to create, web part views, roles, status transitions) and continue without stopping.

STAGE 2. Issue and branch
- If an issue number was given, read it with `gh issue view`. Otherwise create the issue with `gh issue create`, using the sections of the business-cycle issue template filled from the spec (goal from Purpose, roles, data, states and transitions, UI, acceptance criteria, out of scope), with the label type:cycle. Note the issue number.
- Create the branch feature/<issue-number>-<short-name>.

STAGE 3. Implement
- Implement exactly as CLAUDE.md says: provisioning script and README, models, services and their tests, business rules in src/logic with tests, components with tests, the web part. Use the internal names from the spec. Bump the version.
- Run `npm test` and the full ship build (`gulp clean && gulp bundle --ship && gulp package-solution --ship`). Fix until both pass.
- Commit in logical commits (`feat(#<n>): ...`), push the branch, and open the PR with `gh pr create` using the PR template. The description must contain `Closes #<n>`, precise "How to test" steps for the Dev test page, the version change, and the Provisioning section. Note the PR number.

STAGE 4. Prepare the manual test
- If the PR contains a provisioning script, print the exact command for me to run on Dev: the script path, the Dev site URL from CLAUDE.md, and a placeholder for my Entra app client ID. STOP and wait for me to reply "provisioned" (or "skip" if I already ran it).
- Start `gulp serve` from /spfx as a background process so that you are not blocked. Watch its output until it reports that it is serving or shows an error. If it shows a build error, fix it, and run npm test again.
- Tell me: the server is running, the Dev test page URL, and the PR's "How to test" steps. Ask me to reply "approved" or to list problems. STOP.

STAGE 5. Fix loop
- If I list problems: for each one, add a failing test first when it is service or logic behavior, then fix it. Run `npm test` and the ship build. Commit (`fix(#<n>): ...`) and push. The background `gulp serve` rebuilds on its own, so tell me what changed and ask me to refresh and retest. STOP. Repeat until I reply "approved".
- When I reply "approved": stop the background `gulp serve`, and record the current HEAD commit hash as APPROVED_COMMIT.

STAGE 6. Codex review
- Review the branch against main by running `/codex:review --base main`. If the feature touches permissions, approval or status logic, or the data model, also run `/codex:adversarial-review --base main` with focus text taken from the spec: permission trimming, status transitions against the spec, the 5000-item list view threshold, and anything that would break existing columns.
- Try to run these commands yourself. If you cannot run plugin commands, STOP and ask me to type them, and reply "done" when finished. Then read the results from this session.
- Keep a counter of review rounds. The maximum is 3 rounds in the whole run.
- Triage every finding as valid, not valid or unsure, with a one-line reason.
- If there are no valid findings, go to Stage 8. Otherwise go to Stage 7.

STAGE 7. Apply the review comments
- Fix the valid findings (a failing test first for service or logic behavior). Run `npm test` and the ship build. Commit (`fix(#<n>): address Codex review`) and push.
- If rounds remain, run `/codex:review --base main` once more to verify, triage again, and fix again if needed. Stop reviewing when there are no valid findings or the round limit is reached.
- Post one comment on the PR with `gh pr comment`: the rounds run, the findings fixed, and the findings not fixed with the reason for each.
- Code has changed since my approval. Restart `gulp serve` in the background. Tell me exactly what changed (files and findings fixed), which test steps to repeat, and which findings you did not fix and why. Ask me to reply "approved" or to list problems. STOP.
- If I list problems, go to Stage 5. When I reply "approved", record the new HEAD as APPROVED_COMMIT, stop the server, and continue to Stage 8. Do not start another review unless the round limit allows and the fix touched logic, permissions or the data model.

STAGE 8. Merge and close
- Merge only if both are true: I replied "approved" and no commit was pushed after that approval (HEAD equals APPROVED_COMMIT). If the code changed since my last approval, go back and ask for approval. Never merge without it.
- Pre-merge checks: `gh pr view --json mergeable,state` shows the PR is open and mergeable; the version in config/package-solution.json is higher than on main; `npm test` and the ship build pass on HEAD; `git status` is clean; the PR description has the Provisioning section filled; the Codex summary comment is on the PR. If a check fails, STOP and tell me.
- Merge with `gh pr merge <pr-number> --squash --delete-branch`. Then `git checkout main` and `git pull`.
- Check the issue is closed with `gh issue view <n> --json state`. If it is still open, close it with `gh issue close <n> --comment "Closed by PR #<pr-number>"`.
- Tell me: what shipped, the PR and issue numbers, the new version, the provisioning script path and the run order (script first, then the package), and the next step: ask me to say "release" if I want you to build the .sppkg and create the GitHub Release. Do not create the release unless I say so.
