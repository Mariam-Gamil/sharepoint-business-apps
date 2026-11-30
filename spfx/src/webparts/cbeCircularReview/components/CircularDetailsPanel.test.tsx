import * as React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { CircularDetailsPanel, ICircularDetailsPanelProps } from './CircularDetailsPanel';
import { circular } from './__tests__/fixtures';

const renderPanel = (overrides: Partial<ICircularDetailsPanelProps> = {}): ICircularDetailsPanelProps => {
  const props: ICircularDetailsPanelProps = {
    isOpen: true,
    circular: circular(),
    loading: false,
    canEditItems: true,
    saving: false,
    onDismiss: jest.fn(),
    onApprove: jest.fn(),
    onReject: jest.fn(),
    ...overrides
  };
  render(<CircularDetailsPanel {...props} />);
  return props;
};

const checkbox = (name: string): HTMLInputElement => screen.getByRole('checkbox', { name }) as HTMLInputElement;

describe('CircularDetailsPanel: read-only fields', () => {
  it('shows every analysis field, with Arabic text set to auto direction', () => {
    renderPanel();

    expect(screen.getByRole('heading', { name: 'تعميم بشأن كفاية رأس المال' })).toHaveAttribute('dir', 'auto');
    expect(screen.getByText('Banks must hold more capital.')).toHaveAttribute('dir', 'auto');
    expect(screen.getByText('Capital rules affect Finance and Compliance.')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('11/29/2026 10:00 AM')).toBeInTheDocument();
    expect(screen.getByText('CBE-2026-041')).toBeInTheDocument();
    const actions = screen.getAllByRole('listitem').filter((li) => li.getAttribute('dir') === 'auto');
    expect(actions.map((li) => li.textContent)).toEqual(['Update policy', 'Train staff']);
  });

  it('shows "Not stated" and "None stated" for empty values', () => {
    renderPanel({ circular: circular({ effectiveDateText: '', requiredActions: [] }) });

    expect(screen.getByText('Not stated')).toBeInTheDocument();
    expect(screen.getByText('None stated')).toBeInTheDocument();
  });

  it('opens the PDF and the CBE source in a new tab without access to this page', () => {
    renderPanel();

    const pdf = screen.getByRole('link', { name: /Open PDF/ });
    const source = screen.getByRole('link', { name: /CBE source/ });
    expect(pdf).toHaveAttribute('href', '/sites/dev/CBE Regulations/circular-41.pdf');
    expect(source).toHaveAttribute('href', 'https://www.cbe.org.eg/en/circulars/41');
    [pdf, source].forEach((link) => {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });

  it('shows no source link when there is no safe URL', () => {
    renderPanel({ circular: circular({ sourceUrl: undefined }) });

    expect(screen.queryByRole('link', { name: /CBE source/ })).toBeNull();
  });

  it('shows column text literally, never as HTML', () => {
    renderPanel({ circular: circular({ summary: '<img src=x onerror=alert(1)>' }) });

    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });

  it('shows the loading state', () => {
    renderPanel({ circular: undefined, loading: true });

    expect(screen.getByText('Loading circular')).toBeInTheDocument();
  });

  it('shows the load error', async () => {
    renderPanel({ circular: undefined, loadError: 'Could not load the circulars. Try again later.' });

    expect(await screen.findByText('Could not load the circulars. Try again later.')).toBeInTheDocument();
  });
});

describe('CircularDetailsPanel: editable (Awaiting review, editor)', () => {
  it('pre-fills Final teams from FinalTeams', () => {
    renderPanel();

    expect(checkbox('Compliance').checked).toBe(true);
    expect(checkbox('Finance').checked).toBe(false);
    expect(screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-label') ?? c.closest('label')?.textContent)).toHaveLength(6);
  });

  it('pre-fills Final teams from SuggestedTeams when FinalTeams is empty (DEC-02)', () => {
    renderPanel({ circular: circular({ finalTeams: [] }) });

    expect(checkbox('Finance').checked).toBe(true);
    expect(checkbox('Compliance').checked).toBe(true);
    expect(checkbox('IT').checked).toBe(false);
  });

  it('blocks Approve without a team and does not call onApprove', async () => {
    const props = renderPanel();

    fireEvent.click(checkbox('Compliance'));
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    expect(await screen.findByText('Select at least one team to approve.')).toBeInTheDocument();
    expect(screen.queryByText(/Approve and notify/)).toBeNull();
    expect(props.onApprove).not.toHaveBeenCalled();
  });

  it('asks for confirmation naming the teams, then approves with the teams and note', () => {
    const props = renderPanel();

    fireEvent.click(checkbox('IT'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Review note' }), { target: { value: 'Urgent' } });
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    const dialog = screen.getByRole('alertdialog', { name: /Approve circular/ });
    expect(within(dialog).getByText('Approve and notify Compliance, IT?')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));

    expect(props.onApprove).toHaveBeenCalledWith(['Compliance', 'IT'], 'Urgent');
  });

  it('does nothing when the confirmation is cancelled', () => {
    const props = renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));

    expect(props.onApprove).not.toHaveBeenCalled();
  });

  it('blocks Reject without a note', async () => {
    const props = renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));

    expect(await screen.findByText('Write the reason in the review note to reject.')).toBeInTheDocument();
    expect(props.onReject).not.toHaveBeenCalled();
  });

  it('confirms and rejects with the note only, even after the teams were edited', () => {
    const props = renderPanel();

    fireEvent.click(checkbox('Legal'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Review note' }), { target: { value: 'Not relevant' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    const dialog = screen.getByRole('alertdialog', { name: /Reject circular/ });
    expect(within(dialog).getByText(/No team will be notified/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));

    expect(props.onReject).toHaveBeenCalledWith('Not relevant');
    expect(props.onApprove).not.toHaveBeenCalled();
  });

  it('disables the buttons while saving', () => {
    renderPanel({ saving: true });

    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled();
    expect(screen.getByText('Saving')).toBeInTheDocument();
  });

  it('shows a save error and keeps the reviewer edits', async () => {
    const item = circular();
    const { rerender } = render(
      <CircularDetailsPanel isOpen circular={item} loading={false} canEditItems saving={false} onDismiss={jest.fn()} onApprove={jest.fn()} onReject={jest.fn()} />
    );
    fireEvent.click(checkbox('IT'));
    rerender(
      <CircularDetailsPanel
        isOpen
        circular={item}
        loading={false}
        canEditItems
        saving={false}
        message={{ type: 'error', text: 'Could not save your decision. Try again later.' }}
        onDismiss={jest.fn()}
        onApprove={jest.fn()}
        onReject={jest.fn()}
      />
    );

    expect(await screen.findByText('Could not save your decision. Try again later.')).toBeInTheDocument();
    expect(checkbox('IT').checked).toBe(true);
  });
});

describe('CircularDetailsPanel: read-only', () => {
  it('has no decision controls for a user without edit permission', () => {
    renderPanel({ canEditItems: false });

    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Review note' })).toBeNull();
  });

  it('tells a read-only user why they cannot decide', async () => {
    renderPanel({ canEditItems: false });

    expect(await screen.findByText(/don't have permission to review it/)).toBeInTheDocument();
  });

  it.each(['Approved', 'Rejected', 'Emailed', 'Failed', 'Needs manual review'])('is read-only for %s and shows who reviewed it', (status) => {
    renderPanel({
      circular: circular({ status, reviewedBy: 'Mona Adel', reviewedAtText: '11/30/2026 9:00 AM', reviewNote: 'Checked' })
    });

    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.getByText('Mona Adel')).toBeInTheDocument();
    expect(screen.getByText('11/30/2026 9:00 AM')).toBeInTheDocument();
    expect(screen.getByText('Checked')).toBeInTheDocument();
  });

  it('shows a conflict warning', async () => {
    renderPanel({
      circular: circular({ status: 'Approved', reviewedBy: 'Mona Adel' }),
      message: { type: 'warning', text: 'This circular was already reviewed by Mona Adel. The list has been refreshed.' }
    });

    expect(await screen.findByText('This circular was already reviewed by Mona Adel. The list has been refreshed.')).toBeInTheDocument();
  });
});
