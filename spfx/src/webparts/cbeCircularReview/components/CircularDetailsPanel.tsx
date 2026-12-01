import * as React from 'react';
import {
  DefaultButton,
  Dialog,
  DialogFooter,
  DialogType,
  Link,
  MessageBar,
  MessageBarType,
  Panel,
  PanelType,
  PrimaryButton,
  Spinner,
  SpinnerSize,
  TextField
} from '@fluentui/react';
import * as strings from 'CbeCircularReviewWebPartStrings';
import { ICircular, Team } from '../../../models/ICircular';
import {
  approveConfirmationTeams,
  canDecide,
  initialTeams,
  normalizeTeams,
  validateApprove,
  validateReject
} from '../../../logic/cbeReview';
import { ConfidenceBadge, StatusBadge, TeamPills } from './StatusBadge';
import { TeamPicker } from './TeamPicker';
import { format } from './CircularList';
import styles from './CbeCircularReview.module.scss';

/** Under this width the details open full width instead of as a side panel. */
export const NARROW_WIDTH = 640;

export type PanelMessage = { type: 'error' | 'warning'; text: string };

export interface ICircularDetailsPanelProps {
  isOpen: boolean;
  /** Undefined while loading or after a load error. */
  circular?: ICircular;
  loading: boolean;
  loadError?: string;
  canEditItems: boolean;
  saving: boolean;
  /** Save error or conflict message, shown above the footer. */
  message?: PanelMessage;
  /** Element that gets focus back when the panel closes (the row's title button). */
  returnFocusTo?: HTMLElement;
  onDismiss: () => void;
  onApprove: (teams: Team[], note: string) => void;
  onReject: (note: string) => void;
}

type Confirm = 'approve' | 'reject' | undefined;

const Field = ({ label, children }: { label: string; children: React.ReactNode }): JSX.Element => (
  <div className={styles.section}>
    <span className={styles.label}>{label}</span>
    {children}
  </div>
);

const TextValue = ({ value, emptyText }: { value: string; emptyText?: string }): JSX.Element => (
  <p className={styles.value} dir="auto">
    {value || emptyText || ''}
  </p>
);

const isNarrow = (): boolean => typeof window !== 'undefined' && window.innerWidth < NARROW_WIDTH;

/** Read-only analysis plus, for an Awaiting review circular and an editor, Final teams, note, Approve and Reject. */
export const CircularDetailsPanel = (props: ICircularDetailsPanelProps): JSX.Element => {
  const { circular, canEditItems, saving } = props;
  const editable = !!circular && canDecide(circular.status, canEditItems);

  const [teams, setTeams] = React.useState<Team[]>([]);
  const [note, setNote] = React.useState('');
  const [teamError, setTeamError] = React.useState<string | undefined>();
  const [noteError, setNoteError] = React.useState<string | undefined>();
  const [confirm, setConfirm] = React.useState<Confirm>();

  // Start again from the item's values whenever a different item, or a fresh read of it, is shown.
  React.useEffect(() => {
    setTeams(circular ? initialTeams(circular.finalTeams, circular.suggestedTeams) : []);
    setNote(circular?.reviewNote ?? '');
    setTeamError(undefined);
    setNoteError(undefined);
    setConfirm(undefined);
  }, [circular]);

  const onApproveClick = (): void => {
    setNoteError(undefined);
    if (!validateApprove(teams).ok) {
      setTeamError(strings.ValidationNoTeam);
      return;
    }
    setTeamError(undefined);
    setConfirm('approve');
  };

  const onRejectClick = (): void => {
    setTeamError(undefined);
    if (!validateReject(note).ok) {
      setNoteError(strings.ValidationNoNote);
      return;
    }
    setNoteError(undefined);
    setConfirm('reject');
  };

  const onConfirm = (): void => {
    const kind = confirm;
    setConfirm(undefined);
    if (kind === 'approve') props.onApprove(normalizeTeams(teams), note);
    if (kind === 'reject') props.onReject(note);
  };

  const footer = (): JSX.Element | null =>
    editable ? (
      <div className={styles.footer}>
        <PrimaryButton text={strings.Approve} onClick={onApproveClick} disabled={saving} />
        <DefaultButton text={strings.Reject} onClick={onRejectClick} disabled={saving} />
        {saving && <Spinner size={SpinnerSize.small} label={strings.Saving} labelPosition="right" />}
      </div>
    ) : null;

  return (
    <Panel
      isOpen={props.isOpen}
      type={isNarrow() ? PanelType.smallFluid : PanelType.large}
      headerText={strings.DetailsTitle}
      closeButtonAriaLabel={strings.CloseLabel}
      isLightDismiss={!saving}
      onDismiss={() => {
        if (!saving) props.onDismiss();
      }}
      elementToFocusOnDismiss={props.returnFocusTo}
      onRenderFooterContent={footer}
      isFooterAtBottom={true}
    >
      {props.loading && <Spinner size={SpinnerSize.medium} label={strings.LoadingDetails} />}

      {props.loadError && (
        <MessageBar messageBarType={MessageBarType.error}>{props.loadError}</MessageBar>
      )}

      {circular && !props.loading && (
        <div>
          <h3 className={styles.heading} dir="auto">
            {circular.title}
          </h3>

          <div className={styles.links}>
            {circular.fileUrl && (
              <Link href={circular.fileUrl} target="_blank" rel="noopener noreferrer">
                {strings.OpenPdf}
                <span className={styles.visuallyHidden}> {strings.OpensInNewTab}</span>
              </Link>
            )}
            {circular.sourceUrl && (
              <Link href={circular.sourceUrl} target="_blank" rel="noopener noreferrer">
                {strings.CbeSource}
                <span className={styles.visuallyHidden}> {strings.OpensInNewTab}</span>
              </Link>
            )}
          </div>

          <Field label={strings.FieldStatus}>
            <StatusBadge status={circular.status} />
          </Field>
          <Field label={strings.FieldSummary}>
            <TextValue value={circular.summary} emptyText={strings.NotStated} />
          </Field>
          <Field label={strings.FieldEffectiveDate}>
            <TextValue value={circular.effectiveDateText} emptyText={strings.NotStated} />
          </Field>
          <Field label={strings.FieldRequiredActions}>
            {circular.requiredActions.length > 0 ? (
              <ul className={styles.actions}>
                {circular.requiredActions.map((action, index) => (
                  <li key={index} dir="auto">
                    {action}
                  </li>
                ))}
              </ul>
            ) : (
              <TextValue value="" emptyText={strings.NoneStated} />
            )}
          </Field>
          <Field label={strings.FieldSuggestedTeams}>
            <TeamPills teams={circular.suggestedTeams} emptyText={strings.NoTeams} />
          </Field>
          <Field label={strings.FieldReason}>
            <TextValue value={circular.reason} emptyText={strings.NotStated} />
          </Field>
          <Field label={strings.FieldConfidence}>
            <ConfidenceBadge confidence={circular.confidence} />
          </Field>
          <Field label={strings.FieldProcessedAt}>
            <TextValue value={circular.processedAtText} emptyText={strings.NotStated} />
          </Field>
          {circular.documentId && (
            <Field label={strings.FieldDocumentId}>
              <TextValue value={circular.documentId} />
            </Field>
          )}

          {editable ? (
            <>
              <TeamPicker
                legend={strings.FieldFinalTeams}
                selected={teams}
                disabled={saving}
                errorMessage={teamError}
                onChange={(next) => {
                  setTeams(next);
                  if (next.length > 0) setTeamError(undefined);
                }}
              />
              <TextField
                label={strings.FieldReviewNote}
                multiline={true}
                rows={4}
                value={note}
                disabled={saving}
                errorMessage={noteError}
                onChange={(_e, value) => {
                  setNote(value ?? '');
                  if ((value ?? '').trim()) setNoteError(undefined);
                }}
                dir="auto"
              />
            </>
          ) : (
            <>
              {circular.status === 'Awaiting review' && !canEditItems && (
                <MessageBar messageBarType={MessageBarType.info}>{strings.ReadOnlyNoPermission}</MessageBar>
              )}
              <Field label={strings.FieldFinalTeams}>
                <TeamPills teams={circular.finalTeams} emptyText={strings.NoTeams} />
              </Field>
              <Field label={strings.FieldReviewNote}>
                <TextValue value={circular.reviewNote} emptyText={strings.NoneStated} />
              </Field>
              {circular.reviewedBy && (
                <Field label={strings.FieldReviewedBy}>
                  <TextValue value={circular.reviewedBy} />
                </Field>
              )}
              {circular.reviewedAtText && (
                <Field label={strings.FieldReviewedAt}>
                  <TextValue value={circular.reviewedAtText} />
                </Field>
              )}
            </>
          )}

          {props.message && (
            <div className={styles.message}>
              <MessageBar messageBarType={props.message.type === 'error' ? MessageBarType.error : MessageBarType.warning}>
                {props.message.text}
              </MessageBar>
            </div>
          )}
        </div>
      )}

      <Dialog
        hidden={!confirm}
        onDismiss={() => setConfirm(undefined)}
        dialogContentProps={{
          type: DialogType.normal,
          title: confirm === 'reject' ? strings.ConfirmRejectTitle : strings.ConfirmApproveTitle,
          subText:
            confirm === 'reject'
              ? strings.ConfirmRejectText
              : format(strings.ConfirmApproveText, approveConfirmationTeams(teams))
        }}
        modalProps={{ isBlocking: true }}
      >
        <DialogFooter>
          <PrimaryButton text={confirm === 'reject' ? strings.Reject : strings.Approve} onClick={onConfirm} />
          <DefaultButton text={strings.Cancel} onClick={() => setConfirm(undefined)} />
        </DialogFooter>
      </Dialog>
    </Panel>
  );
};
