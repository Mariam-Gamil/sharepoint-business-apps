import * as React from 'react';
import { Link, Spinner, SpinnerSize } from '@fluentui/react';
import styles from './Announcements.module.scss';
import type { IAnnouncementsProps } from './IAnnouncementsProps';
import type { IAnnouncement } from '../../../models/IAnnouncement';
import { ServiceError } from '../../../services/ServiceError';
import {
  getHomepageMessage,
  HomepageState,
  selectHomepageAnnouncements,
  shouldShowViewAll
} from '../../../logic/announcements';
import { AnnouncementCard } from './AnnouncementCard';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'loaded'; items: IAnnouncement[] }
  | { kind: 'message'; state: HomepageState };

/** Homepage Announcements component: Widget Title, optional "View all" button, up to 3 Featured cards. */
const Announcements = (props: IAnnouncementsProps): JSX.Element => {
  const { widgetTitle, viewAllUrl, listTitle, service, isEditMode, maxItems } = props;
  const [load, setLoad] = React.useState<LoadState>({ kind: 'loading' });

  React.useEffect(() => {
    let cancelled = false;

    if (!service) {
      setLoad({ kind: 'message', state: 'noListName' });
      return undefined;
    }

    setLoad({ kind: 'loading' });
    service
      .getFeatured(maxItems)
      .then((items) => {
        if (cancelled) return;
        const shown = selectHomepageAnnouncements(items, maxItems);
        setLoad(shown.length > 0 ? { kind: 'loaded', items: shown } : { kind: 'message', state: 'empty' });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const notFound = error instanceof ServiceError && error.kind === 'ListNotFound';
        setLoad({ kind: 'message', state: notFound ? 'listNotFound' : 'loadFailed' });
      });

    return () => {
      cancelled = true;
    };
  }, [service, maxItems]);

  return (
    <section className={styles.announcements} aria-label={widgetTitle}>
      <div className={styles.header}>
        <h2 className={styles.widgetTitle}>{widgetTitle}</h2>
        {shouldShowViewAll(viewAllUrl) && (
          <Link className={styles.viewAll} href={viewAllUrl.trim()}>
            View all<span className={styles.arrow} aria-hidden="true"> →</span>
          </Link>
        )}
      </div>

      {load.kind === 'loading' && <Spinner size={SpinnerSize.medium} label="Loading announcements" />}

      {load.kind === 'message' && (
        <p className={styles.message} role="status">
          {getHomepageMessage(load.state, isEditMode, listTitle)}
        </p>
      )}

      {load.kind === 'loaded' && (
        <ul className={styles.cards} data-count={load.items.length}>
          {load.items.map((item) => (
            <li key={item.id} className={styles.cardSlot}>
              <AnnouncementCard announcement={item} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default Announcements;
