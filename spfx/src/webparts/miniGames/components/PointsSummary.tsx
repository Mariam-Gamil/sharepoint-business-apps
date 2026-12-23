import * as React from 'react';
import { Spinner, SpinnerSize } from '@fluentui/react';
import * as strings from 'MiniGamesWebPartStrings';
import type { IPointsSummary } from '../../../models/IPointsLedger';
import { eligibilityMessage } from '../../../logic/pointsLedger';
import { CoinIcon, FlameIcon } from './ui';
import styles from './MiniGames.module.scss';

export interface IPointsSummaryProps {
  summary?: IPointsSummary;
  loading: boolean;
}

/**
 * Rewards section: total and today's points as 3D coin and flame chips, plus the earn/practice banner (FR-028).
 * Shared look for every points web part. Status is always in text, not only colour.
 */
export const PointsSummary: React.FC<IPointsSummaryProps> = ({ summary, loading }) => {
  if (loading) {
    return (
      <div className={`${styles.rewards} ${styles.heroLoading}`}>
        <Spinner size={SpinnerSize.small} label={strings.LoadingPoints} labelPosition="right" />
      </div>
    );
  }
  if (!summary) {
    return null;
  }

  const practice = eligibilityMessage(summary) === 'practice';
  return (
    <div className={styles.rewards}>
      <dl className={styles.totals}>
        <div className={styles.total}>
          <dt>{strings.TotalPointsLabel}</dt>
          <dd>
            <CoinIcon size={32} className={`${styles.totalIcon} ${styles.coin}`} />
            {summary.total}
          </dd>
        </div>
        <div className={styles.total}>
          <dt>{strings.TodayPointsLabel}</dt>
          <dd>
            <FlameIcon size={30} className={`${styles.totalIcon} ${styles.coin}`} />
            {summary.today}
          </dd>
        </div>
      </dl>
      <p className={`${styles.banner} ${practice ? styles.bannerPractice : styles.bannerEarn}`} role="status">
        <span className={styles.bannerDot} aria-hidden="true" />
        {practice ? strings.AlreadyEarnedToday : strings.CanEarnToday}
      </p>
    </div>
  );
};
