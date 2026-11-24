# Announcements

> Source: user story and use case "Announcements backend" (primary actor: Admin), plus an older "Recent News & Announcements" widget note. Where they disagree, the user story wins. Open questions were closed with the simplest option (owner's instruction, 2026-11-24). Each answer is recorded under [Decisions](#decisions).

## Purpose
Admins configure the Announcements web part, create and manage announcement records in a SharePoint list, feature up to 3 of them on the homepage, and send them to the organization by Microsoft Teams and/or email, so that employees receive important company news through the right channels.

General rules:
- The portal is single-language (English). There are no per-language fields.
- There is no approval step. Any admin publishes directly.
- List: **BCT News & Announcements**. The list and its Category options already exist on the site.

## Roles
| Role | SharePoint group | Can do |
|------|------------------|--------|
| Admin | Site Owners | Edit the homepage and configure the Announcements web part properties. Create, edit and delete records in BCT News & Announcements. Add, rename and remove Category options. |
| Employee | Site Members and Site Visitors (Read on the list) | See the Featured announcements on the homepage component. Receive Teams and email notifications. |
| System (SharePoint) | n/a | Stores records, enforces required columns and URL format, keeps the Created date and Created By. |
| Teams / Email | n/a | Notification channels, handled outside this web part (see Notifications). |

Access control comes from SharePoint list permissions, not from the web part. Employees have Read on the list, which the homepage component needs. This also means an employee who opens the list directly can see draft and notification-only records (accepted, see DEC-01).

## Lists
### BCT News & Announcements
Existing list. The internal names below are the decided names (DEC-03). The first Dev provisioning run confirms them.

| Column | Internal name | Type | Required | Notes |
|--------|---------------|------|----------|-------|
| Title | `Title` | Single line of text | Yes | No character limit. Truncated with "…" on the homepage (1 line). |
| Category | `Category` | Choice, single select, dropdown with type-to-filter | Yes | Starter options: News, Organization, CMMI, ISO, Salary. Admins can add, rename or remove options in list settings. Renaming updates every record that uses it. Removing leaves those records blank (EX-08). Shown as plain text on the homepage. |
| Description | `Description` | Multiple lines of plain text | Yes | No character limit. Truncated with "…" on the homepage (2 lines). |
| Featured | `Featured` | Yes/No (checkbox) | No | If ticked, the record can be shown on the homepage (the 3 newest Featured only). Filtered on by the web part, so it **must be indexed**. |
| Link | `Link` | Hyperlink | No | Any destination (Microsoft Form, poll, page). If set, the Title on the homepage is clickable and opens it in a new tab. Valid URL format only, reachability not checked. |
| Image URL | `ImageURL` | Hyperlink | No | Any image type. Valid URL format only, reachability not checked. Empty, broken or failing images show the default image (DEC-10). |
| ExpirationDate | `ExpirationDate` | Date | No | No validation: past dates are accepted. Has **no effect**: the record stays in the list and on the homepage after the date passes. Not used by the web part. |
| SendChannelNotification | `SendChannelNotification` | Yes/No (checkbox) | No | If ticked, the announcement is sent to the organization through Microsoft Teams on every save. |
| SendInMail | `SendInMail` | Yes/No (checkbox) | No | If ticked, the announcement is sent to the organization by email on every save. |
| Created | `Created` | Date and time (built-in) | System | Sort key for the homepage (newest first). Shown on the homepage. Does not change when the record is edited. Sorted on by the web part, so it **must be indexed**. |
| Created By | `Author` | Person (built-in) | System | The homepage shows the display name only (`Author/Title`), no photo. Read with `.expand('Author')`. |

Indexes needed (5000-item list view threshold): `Featured` and `Created`. The provisioning script adds missing columns and indexes only. It never changes existing columns, and it adds the starter Category options only when it creates the Category column.

### Web part properties (Announcements web part)
Stored in the web part property pane, not in a list.

| Property | Type | Required | Default | Notes |
|----------|------|----------|---------|-------|
| Widget Title | Text | Yes | `Announcement` | No character limit. Shown above the announcements and wraps onto the next line when long. |
| List Name | Text | No (can be saved empty) | `BCT News & Announcements` | The data source list title. Checked only when the page is displayed. |
| View All URL | Text | No | empty | When set, a "View all" button is shown and opens the URL in the same tab. When empty, the button is hidden. No format check. |

## Status model
There is no Status column and no approval. A record's "state" comes from its three checkboxes, which are independent of each other:

| Status | Next allowed | Who can move it | Side effects |
|--------|--------------|-----------------|--------------|
| Draft (nothing ticked) | Any combination of Featured, SendChannelNotification, SendInMail | Admin | Not on the homepage and not sent (ALT-01). Nothing labels it as a draft (BG-03). |
| Featured | Unticked (back to Draft), or any notification added | Admin | Shown on the homepage if it is among the 3 newest Featured records (by Created). Older Featured records are hidden without warning (ALT-07). |
| Notification only | Featured added, notifications unticked | Admin | Sent through each ticked channel on save. Not on the homepage (ALT-02). |
| Featured + notification | Any change | Admin | Shown on the homepage and sent through each ticked channel on save. |
| Deleted | n/a | Admin | Removed from the list and the homepage. Notifications already sent stay with recipients (ALT-14). |

Rules that apply to every state:
- A Teams or email notification is sent **every time** the record is saved with that checkbox ticked: at creation and on every later edit, even for small changes (ALT-10, ALT-17, BG-14).
- Unticking a checkbox does not recall notifications already sent. Sent notifications can never be recalled (ALT-19, BG-02).
- Editing a record does not change its homepage position or its displayed date, because both use Created (ALT-10).
- ExpirationDate never changes the state (ALT-11, ALT-12).

## Validation rules
Default rule: a required field blocks the save when empty and shows **"You can't leave this blank."** below the field. Optional fields, when filled in, must pass their format rule. The only exception is List Name, which can be saved empty.

List form (enforced by SharePoint's own column settings, not by the web part):
- V-01: Title, Category and Description are required (EX-01).
- V-02: Link and Image URL, when filled in, must be valid URL formats. The save is blocked with SharePoint's built-in hyperlink message (EX-02, DEC-09).
- V-03: Link and Image URL are not checked for reachability. A dead Link opens an error page in a new tab (EX-03). A broken Image URL shows the default image (EX-04).
- V-04: ExpirationDate has no validation. Past dates, and dates before Created, are accepted (ALT-12).
- V-05: A record whose Category option was removed has a blank Category. Saving it again is blocked by V-01 until a new Category is chosen (EX-08).

Web part properties:
- V-06: Widget Title is required. The property pane shows "You can't leave this blank." when it is empty (EX-01).
- V-07: List Name can be saved empty (EX-05), and is not checked against the site when saved (EX-06).
- V-08: View All URL is optional and has no format check.

Homepage display rules H-01 to H-12 (implemented in `src/logic/`, tested for every case):
- H-01: Show only records with Featured = Yes.
- H-02: Sort by Created, newest first. Show at most 3. No scrolling, paging or carousel.
- H-03: With 1 or 2 Featured records, the layout adjusts with no empty slots (ALT-08). On narrow screens the cards stack vertically (DEC-13).
- H-04: Title is clickable only when Link is set, and opens Link in a new tab. Only the Title is clickable, not the image or the card (ALT-04, ALT-05).
- H-05: Image: use Image URL. If it is empty, broken or fails to render, show the default image, the same for every Category and record (ALT-06, EX-04).
- H-06: Title is truncated with "…" after 1 line and Description after 2 lines. The full text is not shown on hover (ALT-13).
- H-07: Category is plain text. A record with a blank Category is still shown, with no Category text (DEC-14).
- H-08: Created By shows the display name only, no photo.
- H-09: Created date: calendar icon + `MMM DD, YYYY | hh:mm AM/PM`, for example 📅 May 13, 2026 | 04:47 PM, in the viewer's browser time zone (DEC-06).
- H-10: No hover effects on cards or titles.
- H-11: Widget Title is always shown, above the announcements, wrapping when long (ALT-15).
- H-12: "View all" button is shown only when View All URL is set, on the right of the Widget Title row, and opens the URL in the same tab (ALT-16, ALT-20, DEC-11).

Homepage error and empty states (Widget Title always stays visible):
| Case | Page in view mode (everyone) | Page in edit mode (admins) |
|------|------------------------------|----------------------------|
| No Featured records (ALT-09) | "No items found" | "No items found" |
| List Name empty (EX-05) | "No items found" | "Enter a List Name in the web part properties." |
| List not found (EX-06) | "No items found" | "List <title> not found. Run the provisioning script." |
| Missing columns, no permission or network error (EX-07) | "No items found" | "No items found" |

## Notifications
- Channels: Microsoft Teams (SendChannelNotification) and email (SendInMail). They are independent of each other and of Featured.
- Trigger: every save (create or edit) of a record with the checkbox ticked.
- No recall: unticking afterwards or deleting the record does not recall anything.
- Sending is **not** part of this web part or this cycle. Whatever sends the notifications today keeps doing so unchanged. This cycle only keeps the two checkbox columns in the list (DEC-02).

## Reports / views
- **Homepage component (Announcements web part):** a header row with the Widget Title and, on the right, the optional "View all" button. Below it, up to 3 Featured cards, newest first. Each card shows the image, Title (a link if Link is set), Category, Description, Created By name and Created date.
- **Backend list (BCT News & Announcements):** the standard SharePoint list view, used by admins to create, edit and delete records.
- **"View all" listing page:** not part of this cycle. The button only links to whatever URL is configured (SE-16 is out of scope).

## Acceptance criteria
Web part configuration
- [ ] AC-01: The property pane has Widget Title (required), List Name and View All URL. An empty Widget Title shows "You can't leave this blank."
- [ ] AC-02: The Widget Title shows above the announcements and wraps onto the next line when it is long.
- [ ] AC-03: When View All URL is set, a "View all" button appears on the right of the title row and opens the URL in the same tab. When it is empty, no button is shown.
- [ ] AC-04: List Name can be saved empty. When it is empty or matches no list, the Widget Title is shown with "No items found" in view mode, and with the detailed message from the error table in edit mode.

Homepage display
- [ ] AC-05: Only Featured records are shown, at most 3, newest Created first. A 4th, newer Featured record pushes the oldest off.
- [ ] AC-06: With 1 or 2 Featured records the layout has no empty slots. With 0, "No items found" shows below the Widget Title.
- [ ] AC-07: Each card shows the image, Title, Category, Description, Created By display name and the Created date as 📅 MMM DD, YYYY | hh:mm AM/PM in the browser's time zone.
- [ ] AC-08: The Title is a link that opens Link in a new tab only when Link is set. The image and the rest of the card are not clickable.
- [ ] AC-09: An empty, broken or failing Image URL shows the bundled default image.
- [ ] AC-10: The Title is truncated with "…" after 1 line and the Description after 2 lines. There are no hover effects and no tooltips.
- [ ] AC-11: Editing a record does not change its position or its displayed date.
- [ ] AC-12: When the list can't be read (missing columns, no permission, network error), the Widget Title is shown with "No items found".
- [ ] AC-13: The query selects only the needed columns, filters on the indexed Featured column, sorts by Created and uses `top(3)`.
- [ ] AC-14: On a narrow screen the cards stack vertically, with the same truncation.

Backend list
- [ ] AC-15: The provisioning script ensures the list, all columns above and the indexes on Featured and Created exist, without changing existing columns or Category options. A second run reports only "skipped".
- [ ] AC-16: Saving a record with Title, Category or Description empty is blocked with "You can't leave this blank."
- [ ] AC-17: Saving a record with an invalid Link or Image URL format is blocked.
- [ ] AC-18: A record with nothing ticked does not appear on the homepage.

Accessibility
- [ ] AC-19: The Title link and the "View all" button are reachable and usable with the keyboard, and status is never shown by color only.

## Out of scope
- Sending Teams and email notifications, and building or changing whatever sends them (DEC-02).
- Hiding draft or notification-only records from employees who open the list directly. That would need item-level permissions (DEC-01).
- Making ExpirationDate work, or validating it (SE-12, SE-13).
- All Suggested Extras SE-01 to SE-24, including: character limits, rich text, Post Date and scheduled publishing, approval workflow, Status column, pin/priority, audience targeting, templates, broken link checker, 4th-Featured warning, notification control, blocking an empty List Name, role-aware errors beyond the edit-mode messages above, the "View all announcements" page, pagination or carousel, "Read more", clickable image, last-updated date, friendly empty state, Category badges, author hover card, hover behavior.
- Known limitations accepted as they are (from the Business Gaps): BG-01 to BG-14.
- Per-language fields (the portal is English only).

## Decisions
Open questions closed with the simplest option (owner's instruction, 2026-11-24). Change any of them by editing this list and the rules above.

- DEC-01 (Q-01): Admin = Site Owners. Employee = Site Members and Site Visitors, with Read on the list. Drafts are not hidden by permissions.
- DEC-02 (Q-02, D-02): Notifications are out of scope. Whatever sends them today keeps doing so. Content, recipients and channel are not defined in this spec.
- DEC-03 (Q-03): Internal names are the display names without spaces: `Category`, `Description`, `Featured`, `Link`, `ImageURL`, `ExpirationDate`, `SendChannelNotification`, `SendInMail`. If the Dev list turns out to use different names, update this spec before coding.
- DEC-04 (Q-04): Featured is the only homepage filter. There is no separate "Show on homepage" column. "3 rows" means the 3 cards.
- DEC-05 (Q-05): The user story wins over the older note: no character limits (truncate to fit: Title 1 line, Description 2 lines), the `MMM DD, YYYY | hh:mm AM/PM` date format, the "View all" label, and the Widget Title from the property pane (default "Announcement").
- DEC-06 (Q-06, D-07): Dates are shown in the viewer's browser time zone.
- DEC-07 (Q-07, D-08): Show whatever display name SharePoint returns for Created By, even if the account is disabled or deleted.
- DEC-08 (Q-08): In view mode everyone sees "No items found" for every error. In edit mode admins see the detailed message from the error table.
- DEC-09 (Q-09, D-06): Link and Image URL use SharePoint's built-in hyperlink validation and its own message. View All URL has no format check.
- DEC-10 (Q-10): The default image is a neutral placeholder bundled in the web part's assets folder. It can be swapped later without a spec change.
- DEC-11 (Q-11, D-15): The "View all" button sits on the right of the Widget Title row.
- DEC-12 (Q-12): BG-13 stays as a known limitation.
- DEC-13 (Q-13, D-09): On narrow screens the cards stack vertically, with the same truncation.
- DEC-14 (Q-14, D-12): A Featured record with a removed Category stays on the homepage, with no Category text.
- DEC-15 (Q-15): The user story replaces the wireframe.

## Open questions
None
