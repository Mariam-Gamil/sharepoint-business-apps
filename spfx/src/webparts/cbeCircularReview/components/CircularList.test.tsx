import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { CircularList, ICircularListProps } from './CircularList';
import { circular, counts } from './__tests__/fixtures';

const renderList = (overrides: Partial<ICircularListProps> = {}): ICircularListProps => {
  const props: ICircularListProps = {
    tab: 'Awaiting review',
    counts: counts(),
    onTabChange: jest.fn(),
    searchText: '',
    onSearchChange: jest.fn(),
    state: { kind: 'ready' },
    items: [circular()],
    pageItemCount: 1,
    pageNumber: 1,
    hasPrevious: false,
    hasNext: false,
    onPrevious: jest.fn(),
    onNext: jest.fn(),
    sortedByIdFallback: false,
    onOpen: jest.fn(),
    ...overrides
  };
  render(<CircularList {...props} />);
  return props;
};

describe('CircularList', () => {
  it('renders the circulars with every column', () => {
    renderList({
      items: [circular({ effectiveDateText: '12/1/2026' }), circular({ id: 42, title: 'Liquidity rules', confidence: 'Low', finalTeams: [] })]
    });

    expect(screen.getByRole('columnheader', { name: 'Title' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Processed at' })).toBeInTheDocument();
    const arabic = screen.getByText('تعميم بشأن كفاية رأس المال');
    expect(arabic).toHaveAttribute('dir', 'auto');
    expect(screen.getByText('12/1/2026')).toBeInTheDocument();
    expect(screen.getAllByText('Compliance').length).toBeGreaterThan(0);
    expect(screen.getByText('Low')).toBeInTheDocument();
    expect(screen.getAllByText('Awaiting review').length).toBeGreaterThan(0);
    expect(screen.getAllByText('11/29/2026 10:00 AM')).toHaveLength(2);
  });

  it('shows "Not stated" for an empty effective date and "None" for no teams', () => {
    renderList({ items: [circular({ effectiveDateText: '', finalTeams: [] })] });

    expect(screen.getByText('Not stated')).toBeInTheDocument();
    expect(screen.getByText('None')).toBeInTheDocument();
  });

  it('shows column text literally, never as HTML', () => {
    const { container } = render(
      <CircularList {...renderList({ items: [] })} items={[circular({ title: '<b>bold</b><img src=x onerror=alert(1)>' })]} pageItemCount={1} />
    );

    expect(screen.getByText('<b>bold</b><img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });

  it('opens a circular from its title button with the keyboard', () => {
    const props = renderList();

    const button = screen.getByRole('button', { name: 'Open details of تعميم بشأن كفاية رأس المال' });
    button.focus();
    fireEvent.click(button);

    expect(props.onOpen).toHaveBeenCalledWith(41, button);
  });

  it('opens a circular when the row is clicked', () => {
    const props = renderList();

    fireEvent.click(screen.getByText('High'));

    expect(props.onOpen).toHaveBeenCalledWith(41, expect.any(HTMLElement));
  });

  it('shows the tabs with their counts and reports a tab change', () => {
    const props = renderList();

    expect(screen.getByRole('tab', { name: 'Awaiting review (2)' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Approved (1)' }));

    expect(props.onTabChange).toHaveBeenCalledWith('Approved');
  });

  it('shows tabs without counts while counts are unknown', () => {
    renderList({ counts: undefined });

    expect(screen.getByRole('tab', { name: 'All' })).toBeInTheDocument();
  });

  it('reports search text', () => {
    const props = renderList();

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'capital' } });

    expect(props.onSearchChange).toHaveBeenCalledWith('capital');
  });

  it('shows the loading state', () => {
    renderList({ state: { kind: 'loading' }, items: [] });

    expect(screen.getByText('Loading circulars')).toBeInTheDocument();
  });

  it('shows the error state', async () => {
    renderList({ state: { kind: 'error', message: 'List CBE Regulations not found. Run the provisioning script.' }, items: [] });

    expect(await screen.findByText('List CBE Regulations not found. Run the provisioning script.')).toBeInTheDocument();
  });

  it('shows the Awaiting review empty message', () => {
    renderList({ items: [], pageItemCount: 0 });

    expect(screen.getByRole('status')).toHaveTextContent('No circulars awaiting review');
  });

  it('shows the generic empty message on other tabs', () => {
    renderList({ tab: 'Failed', items: [], pageItemCount: 0 });

    expect(screen.getByRole('status')).toHaveTextContent('No circulars with this status');
  });

  it('tells a search with no match apart from an empty tab', () => {
    renderList({ items: [], pageItemCount: 3, searchText: 'zzz' });

    expect(screen.getByRole('status')).toHaveTextContent('No circulars on this page match your search.');
  });

  it('pages with Previous and Next', () => {
    const props = renderList({ pageNumber: 2, hasPrevious: true, hasNext: true });

    expect(screen.getAllByText('Page 2').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));

    expect(props.onNext).toHaveBeenCalled();
    expect(props.onPrevious).toHaveBeenCalled();
  });

  it('hides paging when there is only one page', () => {
    renderList();

    expect(screen.queryByRole('button', { name: 'Next page' })).toBeNull();
  });

  it('notes the ID-order fallback', async () => {
    renderList({ sortedByIdFallback: true });

    expect(await screen.findByText(/sorted by upload order/)).toBeInTheDocument();
  });
});
