import * as React from 'react';
import styles from './NewsList.module.scss';
import type { INewsListProps } from './INewsListProps';
import * as strings from 'NewsListWebPartStrings';

const formatDate = (isoDate: string, locale: string): string => {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

const NewsList: React.FC<INewsListProps> = ({ title, items, locale }) => (
  <section className={styles.newsList} aria-label={title || strings.DefaultTitle}>
    {title && <h2 className={styles.heading}>{title}</h2>}
    {items.length === 0 ? (
      <p>{strings.NoNewsMessage}</p>
    ) : (
      <ul className={styles.items}>
        {items.map(item => (
          <li key={item.id} className={styles.item}>
            <h3 className={styles.itemTitle}>{item.title}</h3>
            <time className={styles.date} dateTime={item.date}>{formatDate(item.date, locale)}</time>
            <p className={styles.summary}>{item.summary}</p>
          </li>
        ))}
      </ul>
    )}
  </section>
);

export default NewsList;
