import * as React from 'react';
import { ITheme, useTheme } from '@fluentui/react';
import styles from './CbeCircularReview.module.scss';

/** Accent per status. The text label is always shown, so color is never the only cue. */
const statusAccent = (status: string, theme: ITheme): string => {
  switch (status) {
    case 'Awaiting review':
      return theme.palette.themePrimary;
    case 'Approved':
    case 'Emailed':
      return theme.semanticColors.successIcon;
    case 'Rejected':
    case 'Failed':
      return theme.semanticColors.errorIcon;
    case 'Needs manual review':
      return theme.semanticColors.warningIcon;
    default:
      return theme.palette.neutralTertiary;
  }
};

const confidenceAccent = (confidence: string, theme: ITheme): string => {
  switch (confidence) {
    case 'High':
      return theme.semanticColors.successIcon;
    case 'Medium':
      return theme.semanticColors.warningIcon;
    case 'Low':
      return theme.semanticColors.errorIcon;
    default:
      return theme.palette.neutralTertiary;
  }
};

interface IBadgeProps {
  text: string;
  accent: string;
  emptyText: string;
  srPrefix?: string;
}

const Badge = ({ text, accent, emptyText, srPrefix }: IBadgeProps): JSX.Element => {
  const theme = useTheme();
  if (!text) {
    return <span>{emptyText}</span>;
  }
  return (
    <span
      className={styles.badge}
      style={{
        color: theme.semanticColors.bodyText,
        background: theme.semanticColors.bodyStandoutBackground,
        borderColor: theme.semanticColors.bodyDivider,
        borderLeftColor: accent
      }}
    >
      {srPrefix && <span className={styles.visuallyHidden}>{srPrefix} </span>}
      {text}
    </span>
  );
};

export const StatusBadge = ({ status, srPrefix }: { status: string; srPrefix?: string }): JSX.Element => {
  const theme = useTheme();
  return <Badge text={status} accent={statusAccent(status, theme)} emptyText="—" srPrefix={srPrefix} />;
};

export const ConfidenceBadge = ({ confidence, srPrefix }: { confidence: string; srPrefix?: string }): JSX.Element => {
  const theme = useTheme();
  return <Badge text={confidence} accent={confidenceAccent(confidence, theme)} emptyText="—" srPrefix={srPrefix} />;
};

/** Team names as pills. Shows `emptyText` when there are none. */
export const TeamPills = ({ teams, emptyText }: { teams: readonly string[]; emptyText: string }): JSX.Element => {
  const theme = useTheme();
  if (teams.length === 0) {
    return <span>{emptyText}</span>;
  }
  return (
    <ul className={styles.pills}>
      {teams.map((team) => (
        <li
          key={team}
          className={styles.pill}
          style={{ color: theme.semanticColors.bodyText, borderColor: theme.semanticColors.inputBorder }}
        >
          {team}
        </li>
      ))}
    </ul>
  );
};
