import * as React from 'react';
import { Checkbox, MessageBarType, MessageBar } from '@fluentui/react';
import { Team, TEAMS } from '../../../models/ICircular';
import styles from './CbeCircularReview.module.scss';

export interface ITeamPickerProps {
  legend: string;
  selected: readonly Team[];
  disabled: boolean;
  /** Validation message shown under the checkboxes. */
  errorMessage?: string;
  onChange: (teams: Team[]) => void;
}

/** The six Final teams checkboxes, always in the same order. */
export const TeamPicker = ({ legend, selected, disabled, errorMessage, onChange }: ITeamPickerProps): JSX.Element => {
  const toggle = (team: Team, checked: boolean): void => {
    const next = TEAMS.filter((t) => (t === team ? checked : selected.indexOf(t) >= 0));
    onChange(next);
  };

  return (
    <fieldset className={styles.fieldset} aria-describedby={errorMessage ? 'cbe-team-error' : undefined}>
      <legend>{legend}</legend>
      <div className={styles.checkboxes}>
        {TEAMS.map((team) => (
          <Checkbox
            key={team}
            label={team}
            checked={selected.indexOf(team) >= 0}
            disabled={disabled}
            onChange={(_e, checked) => toggle(team, checked === true)}
          />
        ))}
      </div>
      {errorMessage && (
        <div id="cbe-team-error">
          <MessageBar messageBarType={MessageBarType.error}>{errorMessage}</MessageBar>
        </div>
      )}
    </fieldset>
  );
};
