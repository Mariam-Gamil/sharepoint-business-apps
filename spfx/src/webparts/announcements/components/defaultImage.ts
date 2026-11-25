/**
 * The single default image (spec H-05, DEC-10): shown when Image URL is empty, broken or fails to render.
 * Navy panel with an outlined megaphone, matching the portal's announcement banner style.
 * Inlined as an SVG data URI, so it needs no asset loader and no network call. Replace this string to change it.
 */
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">' +
  '<rect width="320" height="180" fill="#1f4e99"/>' +
  '<g fill="none" stroke="#8fb3ea" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">' +
  '<path d="M128 78v24h20l46 22V56l-46 22z"/>' +
  '<path d="M148 102l8 26h14l-6-22"/>' +
  '<path d="M194 76a14 14 0 0 1 0 28"/>' +
  '</g>' +
  '</svg>';

export const DEFAULT_ANNOUNCEMENT_IMAGE: string = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
