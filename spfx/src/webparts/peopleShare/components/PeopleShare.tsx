import * as React from 'react';
import { getId, PrimaryButton } from '@fluentui/react';
import styles from './PeopleShare.module.scss';
import type { IPeopleShareProps } from './IPeopleShareProps';
import { getSafeDestinationUrl, resolveBackgroundSrc } from '../../../logic/peopleShare';

/**
 * People Share card (specs/001-people-share): decorative background, fixed title and description,
 * and a "Submit" link that opens the destination in a new tab. Reads no SharePoint data.
 */
const PeopleShare = (props: IPeopleShareProps): JSX.Element => {
  const { title, description, submitLabel, opensInNewTabText, destinationUrl, backgroundImageUrl, defaultBackgroundSrc } =
    props;

  // Edge Cases: a background image that fails to load falls back to the default. A new URL gets a fresh try.
  const [imageFailed, setImageFailed] = React.useState(false);
  React.useEffect(() => {
    setImageFailed(false);
  }, [backgroundImageUrl]);

  // Stable ids per instance, so several People Share sections on one page do not clash.
  const [baseId] = React.useState(() => getId('peopleShare'));
  const titleId = `${baseId}-title`;
  const newTabId = `${baseId}-newtab`;

  const href = getSafeDestinationUrl(destinationUrl);
  const backgroundSrc = resolveBackgroundSrc(backgroundImageUrl, imageFailed, defaultBackgroundSrc);

  return (
    <section className={styles.peopleShare} aria-labelledby={titleId}>
      <img
        className={styles.background}
        src={backgroundSrc}
        alt=""
        aria-hidden="true"
        onError={() => {
          if (backgroundSrc !== defaultBackgroundSrc) setImageFailed(true);
        }}
      />
      <div className={styles.content}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <p className={styles.description}>{description}</p>
        {href && (
          <>
            <PrimaryButton
              className={styles.submit}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-describedby={newTabId}
              text={submitLabel}
            />
            <span id={newTabId} className={styles.visuallyHidden}>
              {opensInNewTabText}
            </span>
          </>
        )}
      </div>
    </section>
  );
};

export default PeopleShare;
