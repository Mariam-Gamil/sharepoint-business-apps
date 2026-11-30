# Contract: People Share web part

**Feature**: [spec.md](../spec.md) | **Data model**: [data-model.md](../data-model.md)

The web part exposes two interfaces: the property pane (for page owners) and the rendered section (for employees and assistive technology).

## 1. Toolbox entry (manifest)

| Field | Value |
|-------|-------|
| Alias | `PeopleShareWebPart` |
| Group | Advanced |
| Title | People Share |
| Description | Invites employees to share ideas, suggestions or concerns through People Share. |
| Icon (Fluent font) | `Feedback` |
| `supportsThemeVariants` | `true` |
| Preconfigured properties | `destinationUrl`: `https://intranet/Employees/Pages/advanced-People-Search.aspx`, `backgroundImageUrl`: `""` |

## 2. Property pane

One page, one group ("Settings").

| Field | Control | Label | Description text | Validation |
|-------|---------|-------|------------------|------------|
| `destinationUrl` | Text field | Submit link | Opens in a new tab when employees select Submit. Leave empty to hide the button. | Empty: OK. Starts with `http://` or `https://`: OK. Anything else: "Enter a link that starts with http:// or https://." |
| `backgroundImageUrl` | Text field | Background image URL | Leave empty to use the default image. | None. |

There are no fields for the title, description or button label.

## 3. Rendered section (DOM and accessibility)

```text
<section aria-labelledby="{id}-title">          region with the title as its name
  <img src="{resolved background}" alt="" aria-hidden="true">   decorative, behind the text
  <h2 id="{id}-title">People Share</h2>
  <p>Speak up and share your ideas, suggestions or concerns through People Share that gives you the freedom and anonymity.</p>
  <a href="{safe destinationUrl}" target="_blank" rel="noopener noreferrer"
     aria-describedby="{id}-newtab">Submit</a>     Fluent UI PrimaryButton with href; omitted when no safe URL
  <span id="{id}-newtab" class="visually-hidden">(opens in a new tab)</span>
</section>
```

Visual design: [design/people-share-design.png](../design/people-share-design.png), with the placeholder icon replaced by [design/default-background.svg](../design/default-background.svg). Layers and sizes: research R-10. Text and button label follow the spec, not the design's placeholders ("Primary CTA", lower-case "people share").

Behaviour guarantees:

| # | Given | Then |
|---|-------|------|
| C-01 | Any state | Title, description text and "Submit" label are exactly as in spec FR-002 to FR-004. |
| C-02 | Safe `destinationUrl` | The link has `href` = the trimmed URL, `target="_blank"`, `rel="noopener noreferrer"`. |
| C-03 | Empty or unsafe `destinationUrl` | No "Submit" link is rendered; title and description still show. |
| C-04 | Keyboard | The "Submit" link is in the tab order, shows a visible focus outline, and Enter opens it. |
| C-05 | Screen reader | The link is announced as "Submit" with the description "(opens in a new tab)". The image is not announced. |
| C-06 | `backgroundImageUrl` empty | The default background image is shown. |
| C-07 | Background image fails to load | The default background image is shown; the text stays readable on the gradient and overlay. |
| C-10 | Any state | The card matches the design: rounded corners, orange-to-black gradient, text block and white button at the bottom left (research R-10). |
| C-08 | Narrow container (≤ 320 px) or 200% zoom | Text wraps, nothing is cut off, no horizontal scroll, the button stays visible. |
| C-09 | Any state | No network call to SharePoint and no data is sent anywhere by the web part. |
