# Feature Specification: People Share

**Feature Branch**: `001-people-share`

**Created**: 2026-11-26

**Status**: Draft

**Input**: User description: "A static section that will include: a background image (as design); a title labelled 'People Share'; a description stating 'Speak up and share your ideas, suggestions or concerns through People Share that gives you the freedom and anonymity.'; a call-to-action button labelled 'Submit'. Selecting the button will redirect to a link: https://intranet/Employees/Pages/advanced-People-Search.aspx, which will open in a new browser tab. Figma: (no link provided)"

## Clarifications

### Session 2026-11-26

- Q: Is `https://intranet/Employees/Pages/advanced-People-Search.aspx` the correct page for the People Share "Submit" button? → A: Yes, use this link exactly as given.
- Q: Which of the People Share section's values should a page owner be able to change after adding it to a page? → A: Only the destination link and background image. Title, description and button label are fixed.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Employee discovers People Share and opens it (Priority: P1)

An employee visiting the intranet page sees a "People Share" section with a background image, a title, a short description inviting them to share ideas, suggestions or concerns anonymously, and a "Submit" button. When they select the button, the People Share destination opens in a new browser tab, and the intranet page stays open in the original tab.

**Why this priority**: This is the whole feature. The section exists to point employees to the People Share channel.

**Independent Test**: Open the page that hosts the section, check the title, description, button and background image against the design, then select "Submit" and confirm the destination opens in a new tab.

**Acceptance Scenarios**:

1. **Given** an employee opens the page hosting the section, **When** the page loads, **Then** the section shows the background image, the title "People Share", the description "Speak up and share your ideas, suggestions or concerns through People Share that gives you the freedom and anonymity." and a button labelled "Submit".
2. **Given** the section is shown, **When** the employee selects "Submit" with a mouse, **Then** the destination link opens in a new browser tab and the original page stays open in its tab.
3. **Given** the section is shown, **When** a keyboard user moves focus to "Submit" and presses Enter, **Then** the destination link opens in a new browser tab.
4. **Given** a screen reader user reaches the button, **When** it is announced, **Then** it is announced as a link or button named "Submit" with an indication that it opens in a new tab.

---

### User Story 2 - Page owner places and configures the section (Priority: P2)

A page owner (site admin) adds the People Share section to an intranet page and, if needed, sets the destination link and background image for the environment the page lives in.

**Why this priority**: The section must be placed on a page before employees can use it, and the destination link differs between environments (Dev, Test, Prod). It is secondary to the employee experience.

**Independent Test**: As a page owner, add the section to the Dev test page, set the destination link, publish, and confirm the button opens that link.

**Acceptance Scenarios**:

1. **Given** a page owner edits a page, **When** they add the People Share section and publish without changing anything, **Then** the section shows the default title, description, button label, background image and destination link from this spec.
2. **Given** a page owner edits the section settings, **When** they change the destination link and publish, **Then** the "Submit" button opens the new link in a new tab.
3. **Given** a page owner clears the destination link, **When** the page is shown, **Then** the "Submit" button is not shown (or is shown as unavailable) and nothing broken is displayed.
4. **Given** a page owner edits the section settings, **When** they set a different background image and publish, **Then** the section shows the new image.
5. **Given** a page owner opens the section settings, **When** they look for the title, description or button label, **Then** these cannot be changed: they are fixed to the values in this spec.

---

### Edge Cases

- The background image fails to load: the default image is shown, and the title, description and button stay readable on the design's orange-to-black gradient.
- The description is long on a narrow screen (mobile, a narrow page column): text wraps onto more lines, nothing is cut off, and the button stays visible.
- The destination site is unreachable or the employee has no access to it: the new tab shows the destination's own error or access-denied page. The section does not check reachability.
- The employee's browser blocks new tabs: the browser's own behaviour applies; the section does not add a workaround.
- The destination link is empty (page owner cleared it): see User Story 2, scenario 3.
- High-contrast mode or zoom to 200%: title, description and button stay readable and usable.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The section MUST match the design in `design/people-share-design.png`: a card with rounded corners, an orange-to-black vertical gradient, a background image behind the text, and the title, description and a white button with dark text at the bottom left. The design's placeholder ("broken image") icon is replaced by the default image `design/default-background.svg` (two speech bubbles: an idea and a conversation).
- **FR-002**: The section MUST show the title "People Share".
- **FR-003**: The section MUST show the description "Speak up and share your ideas, suggestions or concerns through People Share that gives you the freedom and anonymity."
- **FR-004**: The section MUST show a call-to-action labelled "Submit".
- **FR-005**: Selecting "Submit" MUST open the destination link in a new browser tab, leaving the current page open.
- **FR-006**: The default destination link MUST be `https://intranet/Employees/Pages/advanced-People-Search.aspx`, exactly as given in the request (confirmed 2026-11-26).
- **FR-007**: The destination link MUST be settable by the page owner without a code change, so each environment (Dev, Test, Prod) can point to its own address.
- **FR-007a**: The background image MUST be settable by the page owner without a code change. When no image is set, the default image from the design is shown.
- **FR-007b**: The title, description and button label MUST be fixed to the values in FR-002, FR-003 and FR-004. The page owner cannot change them.
- **FR-008**: The "Submit" call-to-action MUST be reachable and usable with the keyboard alone and MUST have a visible focus indicator.
- **FR-009**: The "Submit" call-to-action MUST tell assistive technology users that it opens in a new tab.
- **FR-010**: Text MUST meet accessible colour contrast against the background image (or its fallback), and the background image MUST be treated as decorative (not announced by screen readers).
- **FR-011**: The section MUST adapt to the width of the page column it is placed in (full width, one-third column, mobile) without horizontal scrolling or cut-off text.
- **FR-012**: The section MUST NOT collect, store or send any employee data. It only links to the destination.

### Key Entities

- **People Share section settings**: the values the section displays: title, description, button label, destination link and background image. Defaults come from this spec. The page owner can change only the destination link and the background image. Title, description and button label are fixed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the Dev test page, 100% of the displayed text (title, description, button label) matches this spec word for word.
- **SC-002**: In testing, selecting "Submit" opens the destination in a new tab on every attempt with mouse, touch and keyboard, in the supported browsers.
- **SC-003**: The section passes an accessibility check with no critical issues: keyboard operable, focus visible, contrast at WCAG 2.1 AA, new-tab behaviour announced.
- **SC-004**: The section is visible and readable within 2 seconds of the page loading on a normal office connection.
- **SC-005**: A reviewer comparing the section with the design at desktop and mobile widths finds no visible differences in layout, image, typography or button style.

## Assumptions

- The two copies of the requirement in the request are identical and are treated as one requirement.
- The design was supplied as a screenshot on 2026-11-26 (`design/people-share-design.png`), not as a Figma link. Colours and sizes are read from that screenshot (orange about `#FF7A00`). If the Figma file is shared later, its exact values replace them.
- Where the design and this spec differ, the spec wins: the design's button reads "Primary CTA" (a placeholder) and its description writes "people share" in lower case; the section uses "Submit" and "People Share" (FR-003, FR-004).
- "Static" means the section shows fixed content and reads no SharePoint list data. No list, library or column is needed, so no provisioning script is needed.
- Anonymity is a property of the destination site, not of this section. The section only opens the link and does not identify the employee.
- The destination is on the internal network (`https://intranet/...`). Employees without network access to it will see the destination's own error page.
- All employees who can see the page can see the section. There is no audience targeting.
- The portal is single-language (English), as in other business cycles.
