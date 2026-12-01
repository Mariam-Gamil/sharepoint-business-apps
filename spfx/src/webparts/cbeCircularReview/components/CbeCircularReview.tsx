import * as React from 'react';
import { MessageBar, MessageBarType, ThemeProvider } from '@fluentui/react';
import * as strings from 'CbeCircularReviewWebPartStrings';
import type { ICbeCircularReviewProps } from './ICbeCircularReviewProps';
import { DEFAULT_TAB, ICircular, IPageResult, IReviewService, StatusTab, TabCounts, Team } from '../../../models/ICircular';
import { conflictMessageKind, matchesSearch } from '../../../logic/cbeReview';
import { ServiceError } from '../../../services/ServiceError';
import { CircularList, format, ListState } from './CircularList';
import { CircularDetailsPanel, PanelMessage } from './CircularDetailsPanel';
import styles from './CbeCircularReview.module.scss';

interface IDetailState {
  id: number;
  opener?: HTMLElement;
  loading: boolean;
  circular?: ICircular;
  loadError?: string;
  saving: boolean;
  message?: PanelMessage;
}

/** User-facing text for a failed read. ListNotFound and AccessDenied carry their own message. */
const loadErrorText = (error: unknown): string =>
  error instanceof ServiceError && (error.kind === 'ListNotFound' || error.kind === 'AccessDenied') ? error.message : strings.LoadError;

const conflictText = (error: ServiceError): string => {
  if (conflictMessageKind(error.conflict?.currentStatus) === 'Changed') {
    return strings.ConflictChanged;
  }
  return error.conflict?.reviewedBy ? format(strings.ConflictReviewedBy, error.conflict.reviewedBy) : strings.ConflictReviewedUnknown;
};

const saveErrorText = (error: unknown): string =>
  error instanceof ServiceError && error.kind === 'AccessDenied' ? strings.AccessDeniedOnSave : strings.SaveError;

/** Container: owns tabs, counts, cached pages, search, the open circular and decisions. Only this component calls the service. */
const ReviewApp = ({ service, pageSize }: { service: IReviewService; pageSize: number }): JSX.Element => {
  const [tab, setTab] = React.useState<StatusTab>(DEFAULT_TAB);
  const [counts, setCounts] = React.useState<TabCounts | undefined>();
  const [pages, setPages] = React.useState<IPageResult[]>([]);
  const [pageIndex, setPageIndex] = React.useState(0);
  const [listState, setListState] = React.useState<ListState>({ kind: 'loading' });
  const [search, setSearch] = React.useState('');
  const [canEditItems, setCanEditItems] = React.useState(false);
  const [detail, setDetail] = React.useState<IDetailState | undefined>();
  const [banner, setBanner] = React.useState<string | undefined>();
  const [reloadToken, setReloadToken] = React.useState(0);

  // Edit permission: once per service.
  React.useEffect(() => {
    let cancelled = false;
    service
      .canEditItems()
      .then((value) => {
        if (!cancelled) setCanEditItems(value);
      })
      .catch(() => {
        if (!cancelled) setCanEditItems(false);
      });
    return () => {
      cancelled = true;
    };
  }, [service]);

  // Counts: on load and after every decision.
  React.useEffect(() => {
    let cancelled = false;
    service
      .getCounts()
      .then((value) => {
        if (!cancelled) setCounts(value);
      })
      .catch(() => {
        // Counts are a convenience: the tabs still work without them.
        if (!cancelled) setCounts(undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [service, reloadToken]);

  // First page of the selected tab.
  React.useEffect(() => {
    let cancelled = false;
    setListState({ kind: 'loading' });
    service
      .getPage(tab, pageSize)
      .then((page) => {
        if (cancelled) return;
        setPages([page]);
        setPageIndex(0);
        setListState({ kind: 'ready' });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setPages([]);
        setListState({ kind: 'error', message: loadErrorText(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [service, tab, pageSize, reloadToken]);

  const current = pages[pageIndex];
  const pageItems = current?.items ?? [];
  const visible = pageItems.filter((c) => matchesSearch(c, search));

  const goNext = (): void => {
    if (pages[pageIndex + 1]) {
      setPageIndex(pageIndex + 1);
      return;
    }
    if (!current?.next) return;
    setListState({ kind: 'loading' });
    current
      .next()
      .then((page) => {
        setPages((prev) => [...prev.slice(0, pageIndex + 1), page]);
        setPageIndex(pageIndex + 1);
        setListState({ kind: 'ready' });
      })
      .catch((error: unknown) => setListState({ kind: 'error', message: loadErrorText(error) }));
  };

  const loadDetail = (id: number, opener?: HTMLElement, message?: PanelMessage): void => {
    setDetail({ id, opener, loading: true, saving: false, message });
    service
      .getCircular(id)
      .then((circular) =>
        setDetail((d) => (d && d.id === id ? { ...d, loading: false, circular, loadError: undefined } : d))
      )
      .catch((error: unknown) =>
        setDetail((d) => (d && d.id === id ? { ...d, loading: false, circular: undefined, loadError: loadErrorText(error) } : d))
      );
  };

  const refreshList = (): void => setReloadToken((t) => t + 1);

  const decide = (action: () => Promise<void>, successText: string): void => {
    if (!detail?.circular) return;
    const { id } = detail;
    setDetail((d) => (d ? { ...d, saving: true, message: undefined } : d));
    action()
      .then(() => {
        setDetail(undefined);
        setBanner(successText);
        refreshList();
      })
      .catch((error: unknown) => {
        if (error instanceof ServiceError && error.kind === 'Conflict') {
          // Nothing was written. Show the saved decision and refresh everything.
          refreshList();
          loadDetail(id, detail.opener, { type: 'warning', text: conflictText(error) });
          return;
        }
        setDetail((d) => (d ? { ...d, saving: false, message: { type: 'error', text: saveErrorText(error) } } : d));
      });
  };

  const onApprove = (teams: Team[], note: string): void => {
    const c = detail?.circular;
    if (!c) return;
    decide(() => service.approve(c.id, c.etag ?? '', teams, note), strings.ApprovedMessage);
  };

  const onReject = (note: string): void => {
    const c = detail?.circular;
    if (!c) return;
    decide(() => service.reject(c.id, c.etag ?? '', note), strings.RejectedMessage);
  };

  return (
    <>
      {banner && (
        <MessageBar
          messageBarType={MessageBarType.success}
          onDismiss={() => setBanner(undefined)}
          dismissButtonAriaLabel={strings.DismissMessage}
          role="status"
        >
          {banner}
        </MessageBar>
      )}
      <CircularList
        tab={tab}
        counts={counts}
        onTabChange={(next) => {
          setTab(next);
          setSearch('');
        }}
        searchText={search}
        onSearchChange={setSearch}
        state={listState}
        items={visible}
        pageItemCount={pageItems.length}
        pageNumber={pageIndex + 1}
        hasPrevious={pageIndex > 0}
        hasNext={!!pages[pageIndex + 1] || !!current?.hasNext}
        onPrevious={() => setPageIndex(Math.max(0, pageIndex - 1))}
        onNext={goNext}
        sortedByIdFallback={!!current?.sortedByIdFallback}
        onOpen={(id, opener) => {
          setBanner(undefined);
          loadDetail(id, opener);
        }}
      />
      <CircularDetailsPanel
        isOpen={!!detail}
        circular={detail?.circular}
        loading={!!detail?.loading}
        loadError={detail?.loadError}
        canEditItems={canEditItems}
        saving={!!detail?.saving}
        message={detail?.message}
        returnFocusTo={detail?.opener}
        onDismiss={() => setDetail(undefined)}
        onApprove={onApprove}
        onReject={onReject}
      />
    </>
  );
};

/** CBE Circular Review web part UI. */
const CbeCircularReview = ({ service, configurationMessage, pageSize, theme }: ICbeCircularReviewProps): JSX.Element => {
  const content = (
    <section className={styles.cbeCircularReview} aria-label={strings.WebPartTitle}>
      <h2 className={styles.heading}>{strings.WebPartTitle}</h2>
      {service ? (
        <ReviewApp service={service} pageSize={pageSize} />
      ) : (
        <p className={styles.message} role="status">
          {configurationMessage ?? strings.NoLibraryTitle}
        </p>
      )}
    </section>
  );
  return theme ? <ThemeProvider theme={theme}>{content}</ThemeProvider> : content;
};

export default CbeCircularReview;
