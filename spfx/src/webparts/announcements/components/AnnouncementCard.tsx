import * as React from 'react';
import styles from './Announcements.module.scss';
import type { IAnnouncement } from '../../../models/IAnnouncement';
import { formatAnnouncementDate, getTitleLink, resolveImageSrc } from '../../../logic/announcements';
import { DEFAULT_ANNOUNCEMENT_IMAGE } from './defaultImage';

export interface IAnnouncementCardProps {
  announcement: IAnnouncement;
}

/** One announcement card. Only the Title is clickable, and only when Link is set (H-04). No hover effects (H-10). */
export const AnnouncementCard = ({ announcement }: IAnnouncementCardProps): JSX.Element => {
  const [imageFailed, setImageFailed] = React.useState<boolean>(false);
  const link = getTitleLink(announcement.link);
  const imageSrc = resolveImageSrc(announcement.imageUrl, imageFailed, DEFAULT_ANNOUNCEMENT_IMAGE);

  const onImageError = (): void => {
    // Fall back once. If the default image itself fails, do not loop.
    if (!imageFailed) {
      setImageFailed(true);
    }
  };

  return (
    <article className={styles.card}>
      <img className={styles.image} src={imageSrc} alt="" onError={onImageError} />
      <div className={styles.body}>
        {announcement.category && <span className={styles.category}>{announcement.category}</span>}
        <h3 className={styles.cardTitle}>
          {link ? (
            <a className={styles.titleLink} href={link} target="_blank" rel="noopener noreferrer">
              {announcement.title}
            </a>
          ) : (
            announcement.title
          )}
        </h3>
        <p className={styles.description}>{announcement.description}</p>
        <p className={styles.meta}>
          <span className={styles.author}>{announcement.createdBy}</span>
          <span className={styles.separator} aria-hidden="true">·</span>
          <span className={styles.date}>
            <span aria-hidden="true">📅</span> {formatAnnouncementDate(announcement.created)}
          </span>
        </p>
      </div>
    </article>
  );
};
