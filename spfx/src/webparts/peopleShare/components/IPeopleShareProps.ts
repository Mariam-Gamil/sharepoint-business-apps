export interface IPeopleShareProps {
  /** Fixed title (spec FR-002). */
  title: string;
  /** Fixed description (spec FR-003). */
  description: string;
  /** Fixed button label (spec FR-004). */
  submitLabel: string;
  /** Screen reader hint that the link opens in a new tab (spec FR-009). */
  opensInNewTabText: string;
  /** Page owner setting: the Submit link (data-model.md People Share settings.destinationUrl). */
  destinationUrl?: string;
  /** Page owner setting: the background image (data-model.md People Share settings.backgroundImageUrl). */
  backgroundImageUrl?: string;
  /** Image shown when no background image is set or it fails to load. */
  defaultBackgroundSrc: string;
}
