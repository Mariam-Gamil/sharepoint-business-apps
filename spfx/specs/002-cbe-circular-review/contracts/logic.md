# Contract: pure rules (`src/logic/cbeReview.ts`)

No PnPjs, no React, no globals. "Now" and the user id come in as parameters. Each function gets tests for every allowed and blocked case.

| Function | Signature | Rule (spec ref) |
|---|---|---|
| `initialTeams` | `(finalTeams: string[], suggestedTeams: string[]) => Team[]` | FinalTeams when set, else known SuggestedTeams, picker order (DEC-02) |
| `canDecide` | `(status: string, canEditItems: boolean) => boolean` | Only Awaiting review, only editors (FR-011, FR-012, FR-020) |
| `validateApprove` | `(finalTeams: string[]) => { ok: true } \| { ok: false; reason: 'NoTeam' }` | ≥1 known team (FR-013) |
| `validateReject` | `(note: string) => { ok: true } \| { ok: false; reason: 'NoNote' }` | Non-blank note (FR-014) |
| `buildApprovePayload` | `(finalTeams: Team[], note: string, userId: number, now: Date) => ApprovePayload` | Exact five keys; teams in picker order, de-duplicated (FR-013, FR-017) |
| `buildRejectPayload` | `(note: string, userId: number, now: Date) => RejectPayload` | Four keys, no FinalTeams (FR-014, FR-017) |
| `parseRequiredActions` | `(text: string \| null \| undefined) => string[]` | Split on `\r?\n`, trim, drop empty (FR-009) |
| `safeSourceUrl` | `(value: string \| null \| undefined) => string \| undefined` | https only (FR-021) |
| `statusFilterForTab` | `(tab: StatusTab) => string \| undefined` | OData filter for the six statuses, undefined for All; quotes escaped (FR-002) |
| `matchesSearch` | `(c: Pick<ICircular,'title'\|'summary'>, text: string) => boolean` | Case-insensitive contains in title or summary; blank text matches all (FR-005) |
| `displayTitle` | `(regTitle: string \| null \| undefined, fileName: string) => string` | Fallback to file name (FR-003) |
| `approveConfirmationTeams` | `(finalTeams: Team[]) => string` | "Compliance, IT" for the confirmation text (FR-015) |
| `conflictMessageKind` | `(currentStatus: string \| undefined) => 'AlreadyReviewed' \| 'Changed'` | FR-016 |

`ApprovePayload = { ReviewStatus: 'Approved'; FinalTeams: Team[]; ReviewNote: string; ReviewedById: number; ReviewedAt: string }`
`RejectPayload = { ReviewStatus: 'Rejected'; ReviewNote: string; ReviewedById: number; ReviewedAt: string }`
