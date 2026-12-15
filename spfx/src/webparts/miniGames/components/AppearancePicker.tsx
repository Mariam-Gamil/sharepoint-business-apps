import * as React from 'react';
import * as strings from 'MiniGamesWebPartStrings';
import { GAME_THEMES, resolveAppearance } from './themeCatalog';
import type { IGameAppearance } from './themeCatalog';
import styles from './MiniGames.module.scss';

export interface IAppearancePickerProps {
  appearance: IGameAppearance;
  onChange: (appearance: IGameAppearance) => void;
  onClose: () => void;
  warning?: React.ReactNode;
}

export const AppearancePicker: React.FC<IAppearancePickerProps> = ({ appearance, onChange, onClose, warning }) => {
  const { theme, background } = resolveAppearance(appearance);
  const closeButton = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    closeButton.current?.focus();
  }, []);

  return (
    <section
      className={styles.customizer}
      role="dialog"
      aria-modal={false}
      aria-label={strings.AppearanceSettings}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <div className={styles.customizerHeading}>
        <div>
          <h3 className={styles.customizerTitle}>{strings.AppearanceTitle}</h3>
          <p className={styles.customizerDescription}>{strings.AppearanceDescription}</p>
        </div>
        <button
          ref={closeButton}
          className={styles.customizerClose}
          type="button"
          aria-label={strings.AppearanceToggleClose}
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <div className={styles.customizerContent}>
        <div className={styles.themeSection}>
          <p className={styles.optionLabel}>{strings.ThemeChoiceLabel}</p>
          <div className={styles.themeOptions} role="group" aria-label={strings.ThemeChoiceLabel}>
            {GAME_THEMES.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`${styles.themeOption} ${appearance.themeId === option.id ? styles.themeOptionSelected : ''}`}
                aria-label={option.name}
                aria-pressed={appearance.themeId === option.id}
                onClick={() =>
                  onChange({
                    themeId: option.id,
                    backgroundId: option.backgrounds[0].id
                  })
                }
              >
                <span className={styles.themeSwatch} style={{ background: option.sample }} aria-hidden="true" />
                <span className={styles.themeOptionName}>{option.name}</span>
                {appearance.themeId === option.id && <span className={styles.selectionCheck} aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.backgroundOptions} role="group" aria-label={strings.BackgroundChoiceLabel}>
          <p className={styles.optionLabel}>{strings.BackgroundChoiceLabel}</p>
          <div className={styles.backgroundGrid}>
            {theme.backgrounds.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`${styles.backgroundOption} ${background.id === option.id ? styles.backgroundOptionSelected : ''}`}
                style={{ background: option.scene }}
                aria-pressed={background.id === option.id}
                onClick={() => onChange({ ...appearance, backgroundId: option.id })}
              >
                <span className={styles.backgroundOptionName}>{option.name}</span>
                {background.id === option.id && <span className={styles.selectionCheck} aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.customizerFooter}>
        {warning}
        <button className={styles.customizerDone} type="button" onClick={onClose}>
          {strings.AppearanceDone}
        </button>
      </div>
    </section>
  );
};

export default AppearancePicker;
