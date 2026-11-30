import type { PartialTheme } from '@fluentui/react';
import type { IReviewService } from '../../../models/ICircular';

export interface ICbeCircularReviewProps {
  /** Undefined when the library title is empty or the site URL is invalid. */
  service?: IReviewService;
  /** Message shown instead of the list when there is no service. */
  configurationMessage?: string;
  pageSize: number;
  /** Site theme (section background, dark themes). */
  theme?: PartialTheme;
}
