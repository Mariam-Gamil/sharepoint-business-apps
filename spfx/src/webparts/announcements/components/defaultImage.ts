/**
 * The single default image (spec H-05, DEC-10): shown when Image URL is empty, broken or fails to render.
 * A neutral placeholder inlined as an SVG data URI, so it needs no asset loader and no network call.
 * Replace this string to change the default image.
 */
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">' +
  '<rect width="320" height="180" fill="#edebe9"/>' +
  '<path d="M128 72h18l34-18v72l-34-18h-18z" fill="#a19f9d"/>' +
  '<rect x="146" y="108" width="10" height="22" rx="3" fill="#a19f9d"/>' +
  '<path d="M190 76a20 20 0 0 1 0 28" stroke="#a19f9d" stroke-width="6" fill="none" stroke-linecap="round"/>' +
  '</svg>';

export const DEFAULT_ANNOUNCEMENT_IMAGE: string = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
