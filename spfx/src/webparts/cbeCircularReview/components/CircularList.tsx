import * as React from 'react';
import {
  DefaultButton,
  Link,
  MessageBar,
  MessageBarType,
  Pivot,
  PivotItem,
  SearchBox,
  Spinner,
  SpinnerSize,
  useTheme
} from '@fluentui/react';
import * as strings from 'CbeCircularReviewWebPartStrings';
import { ICircular, STATUS_TABS, StatusTab, TabCounts } from '../../../models/ICircular';
import { ConfidenceBadge, StatusBadge, TeamPills } from './StatusBadge';
import styles from './CbeCircularReview.module.scss';

export type ListState = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready' };

export interface ICircularListProps {
  tab: StatusTab;
  counts?: TabCounts;
  onTabChange: (tab: StatusTab) => void;
  searchText: string;
  onSearchChange: (text: string) => void;
  state: ListState;
  /** Circulars on the current page that match the search. */
  items: ICircular[];
  /** Circulars on the current page before the search, to tell "empty" from "no match". */
  pageItemCount: number;
  pageNumber: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  sortedByIdFallback: boolean;
  onOpen: (id: number, opener: HTMLElement) => void;
}

export const tabLabel = (tab: StatusTab): string => {
  switch (tab) {
    case 'Awaiting review':
      return strings.TabAwaitingReview;
    case 'Approved':
      return strings.TabApproved;
    case 'Rejected':
      return strings.TabRejected;
    case 'Emailed':
      return strings.TabEmailed;
    case 'Needs manual review':
      return strings.TabNeedsManualReview;
    case 'Failed':
      return strings.TabFailed;
    default:
      return strings.TabAll;
  }
};

export const format = (template: string, ...values: Array<string | number>): string =>
  template.replace(/\{(\d+)\}/g, (match, index: string) => {
    const value = values[Number(index)];
    return value === undefined ? match : String(value);
  });

/** Status tabs with counts, search box, the circular table and Previous/Next paging. */
export const CircularList = (props: ICircularListProps): JSX.Element => {
  const { tab, counts, state, items } = props;
  const theme = useTheme();
  const cellBorder = { borderBottomColor: theme.semanticColors.bodyDivider };

  const emptyText = props.pageItemCount > 0 ? strings.NoSearchResults : tab === 'Awaiting review' ? strings.EmptyAwaiting : strings.EmptyTab;

  return (
    <div>
      <div className={styles.tabs}>
        <Pivot
          aria-label={strings.TabsLabel}
          selectedKey={tab}
          headersOnly={true}
          onLinkClick={(item?: PivotItem) => {
            const key = item?.props.itemKey as StatusTab | undefined;
            if (key && key !== tab) props.onTabChange(key);
          }}
        >
          {STATUS_TABS.map((t) => (
            <PivotItem
              key={t}
              itemKey={t}
              headerText={counts ? `${tabLabel(t)} (${counts[t]})` : tabLabel(t)}
            />
          ))}
        </Pivot>
      </div>

      <div className={styles.toolbar}>
        <SearchBox
          className={styles.search}
          placeholder={strings.SearchPlaceholder}
          ariaLabel={strings.SearchLabel}
          value={props.searchText}
          onChange={(_e, value) => props.onSearchChange(value ?? '')}
          onClear={() => props.onSearchChange('')}
        />
      </div>

      {props.sortedByIdFallback && state.kind === 'ready' && (
        <MessageBar messageBarType={MessageBarType.info}>{strings.SortedByIdNote}</MessageBar>
      )}

      {state.kind === 'loading' && <Spinner className={styles.message} size={SpinnerSize.medium} label={strings.Loading} />}

      {state.kind === 'error' && (
        <div className={styles.message}>
          <MessageBar messageBarType={MessageBarType.error}>{state.message}</MessageBar>
        </div>
      )}

      {state.kind === 'ready' && items.length === 0 && (
        <p className={styles.message} role="status">
          {emptyText}
        </p>
      )}

      {state.kind === 'ready' && items.length > 0 && (
        <div className={styles.tableWrap}>
          <table className={styles.table} style={{ color: theme.semanticColors.bodyText }}>
            <thead>
              <tr>
                <th scope="col" style={cellBorder}>{strings.ColumnTitle}</th>
                <th scope="col" style={cellBorder}>{strings.ColumnEffectiveDate}</th>
                <th scope="col" style={cellBorder}>{strings.ColumnSuggestedTeams}</th>
                <th scope="col" style={cellBorder}>{strings.ColumnFinalTeams}</th>
                <th scope="col" style={cellBorder}>{strings.ColumnConfidence}</th>
                <th scope="col" style={cellBorder}>{strings.ColumnStatus}</th>
                <th scope="col" style={cellBorder}>{strings.ColumnProcessedAt}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((circular) => (
                <tr
                  key={circular.id}
                  onClick={(e) => {
                    const button = (e.currentTarget as HTMLElement).querySelector('button');
                    props.onOpen(circular.id, button ?? (e.currentTarget as HTMLElement));
                  }}
                >
                  <td style={cellBorder}>
                    <Link
                      className={styles.titleButton}
                      aria-label={format(strings.OpenCircularLabel, circular.title)}
                      onClick={(e) => {
                        e.stopPropagation();
                        props.onOpen(circular.id, e.currentTarget as HTMLElement);
                      }}
                    >
                      <span dir="auto">{circular.title}</span>
                    </Link>
                  </td>
                  <td style={cellBorder}>{circular.effectiveDateText || strings.NotStated}</td>
                  <td style={cellBorder}>
                    <TeamPills teams={circular.suggestedTeams} emptyText={strings.NoTeams} />
                  </td>
                  <td style={cellBorder}>
                    <TeamPills teams={circular.finalTeams} emptyText={strings.NoTeams} />
                  </td>
                  <td style={cellBorder}>
                    <ConfidenceBadge confidence={circular.confidence} />
                  </td>
                  <td style={cellBorder}>
                    <StatusBadge status={circular.status} />
                  </td>
                  <td style={cellBorder}>{circular.processedAtText}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {state.kind === 'ready' && (props.hasPrevious || props.hasNext) && (
        <nav className={styles.pager} aria-label={format(strings.PageLabel, props.pageNumber)}>
          <DefaultButton text={strings.PreviousPage} disabled={!props.hasPrevious} onClick={props.onPrevious} />
          <span aria-live="polite">{format(strings.PageLabel, props.pageNumber)}</span>
          <DefaultButton text={strings.NextPage} disabled={!props.hasNext} onClick={props.onNext} />
        </nav>
      )}
    </div>
  );
};
