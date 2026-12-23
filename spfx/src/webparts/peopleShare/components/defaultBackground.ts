/**
 * The People Share default background (specs/001-people-share research R-07): two outlined speech bubbles,
 * one with a lightbulb (ideas) and one with three dots (speak up). It replaces the design's placeholder icon.
 * The canvas is transparent so the card's orange-to-black gradient shows through.
 * Source of truth: specs/001-people-share/design/default-background.svg. Keep the two in sync.
 * Inlined as an SVG data URI, so it needs no asset loader and no network call.
 */
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400">' +
  '<g transform="translate(0 40)" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-linecap="round" stroke-linejoin="round">' +
  '<path stroke-width="9" d="M168 80h60a18 18 0 0 1 18 18v30a18 18 0 0 1-18 18h-4v20l-22-20h-34a18 18 0 0 1-18-18v-30a18 18 0 0 1 18-18z"/>' +
  '<path stroke-width="5" d="M198 96a12 12 0 0 0-7 21.7v5h14v-5a12 12 0 0 0-7-21.7z"/>' +
  '<path stroke-width="5" d="M193 130h10"/>' +
  '<path stroke-width="9" d="M75 150h85a20 20 0 0 1 20 20v40a20 20 0 0 1-20 20h-50l-26 22v-22h-9a20 20 0 0 1-20-20v-40a20 20 0 0 1 20-20z"/>' +
  '<g fill="#ffffff" fill-opacity="0.5" stroke="none">' +
  '<circle cx="95" cy="190" r="7"/>' +
  '<circle cx="117.5" cy="190" r="7"/>' +
  '<circle cx="140" cy="190" r="7"/>' +
  '</g>' +
  '</g>' +
  '</svg>';

export const DEFAULT_PEOPLE_SHARE_BACKGROUND: string = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
