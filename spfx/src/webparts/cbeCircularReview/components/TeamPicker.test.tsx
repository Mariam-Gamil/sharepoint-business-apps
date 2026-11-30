import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { TeamPicker } from './TeamPicker';
import { ConfidenceBadge, StatusBadge, TeamPills } from './StatusBadge';

describe('TeamPicker', () => {
  it('shows six labelled checkboxes in the fixed order, inside a labelled group', () => {
    render(<TeamPicker legend="Final teams" selected={['IT']} disabled={false} onChange={jest.fn()} />);

    expect(screen.getByRole('group', { name: 'Final teams' })).toBeInTheDocument();
    const labels = screen.getAllByRole('checkbox').map((c) => c.closest('.ms-Checkbox')?.textContent);
    expect(labels).toEqual(['Credit', 'Finance', 'Legal', 'Compliance', 'Operations', 'IT']);
    expect((screen.getByRole('checkbox', { name: 'IT' }) as HTMLInputElement).checked).toBe(true);
  });

  it('reports the new selection in picker order', () => {
    const onChange = jest.fn();
    render(<TeamPicker legend="Final teams" selected={['IT']} disabled={false} onChange={onChange} />);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Credit' }));
    expect(onChange).toHaveBeenLastCalledWith(['Credit', 'IT']);

    fireEvent.click(screen.getByRole('checkbox', { name: 'IT' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('disables the checkboxes', () => {
    render(<TeamPicker legend="Final teams" selected={[]} disabled={true} onChange={jest.fn()} />);

    screen.getAllByRole('checkbox').forEach((c) => expect(c).toBeDisabled());
  });

  it('shows the validation message', async () => {
    render(<TeamPicker legend="Final teams" selected={[]} disabled={false} errorMessage="Select at least one team to approve." onChange={jest.fn()} />);

    expect(await screen.findByText('Select at least one team to approve.')).toBeInTheDocument();
  });
});

describe('StatusBadge, ConfidenceBadge and TeamPills', () => {
  it.each(['Awaiting review', 'Approved', 'Rejected', 'Emailed', 'Needs manual review', 'Failed', 'Something new'])(
    'always shows the status text %s',
    (status) => {
      render(<StatusBadge status={status} />);
      expect(screen.getByText(status)).toBeInTheDocument();
    }
  );

  it.each(['High', 'Medium', 'Low', 'Other'])('always shows the confidence text %s', (confidence) => {
    render(<ConfidenceBadge confidence={confidence} srPrefix="Confidence" />);
    expect(screen.getByText(confidence)).toBeInTheDocument();
  });

  it('shows a dash for an empty badge', () => {
    render(<ConfidenceBadge confidence="" />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('shows teams as a list, or the empty text', () => {
    const { rerender } = render(<TeamPills teams={['Legal', 'IT']} emptyText="None" />);
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Legal', 'IT']);

    rerender(<TeamPills teams={[]} emptyText="None" />);
    expect(screen.getByText('None')).toBeInTheDocument();
  });
});
