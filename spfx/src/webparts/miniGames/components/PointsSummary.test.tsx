import * as React from 'react';
import { render, screen } from '@testing-library/react';
import { PointsSummary } from './PointsSummary';

describe('PointsSummary', () => {
  it('shows the total, today and the earn banner', () => {
    render(<PointsSummary loading={false} summary={{ total: 42, today: 6, awardedToday: false }} />);

    expect(screen.getByText('Total points').nextSibling).toHaveTextContent('42');
    expect(screen.getByText('Today').nextSibling).toHaveTextContent('6');
    expect(screen.getByRole('status')).toHaveTextContent('You can earn points today');
  });

  it('shows the practice banner when today’s points are already earned', () => {
    render(<PointsSummary loading={false} summary={{ total: 6, today: 6, awardedToday: true }} />);

    expect(screen.getByRole('status')).toHaveTextContent('You already earned points today, so this game is practice');
  });

  it('shows zeros for a new player', () => {
    render(<PointsSummary loading={false} summary={{ total: 0, today: 0, awardedToday: false }} />);

    expect(screen.getByText('Total points').nextSibling).toHaveTextContent('0');
    expect(screen.getByText('Today').nextSibling).toHaveTextContent('0');
  });

  it('shows a labelled spinner while loading', () => {
    render(<PointsSummary loading={true} />);

    expect(screen.getByText('Loading your points')).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('renders nothing without a summary', () => {
    const { container } = render(<PointsSummary loading={false} />);

    expect(container).toBeEmptyDOMElement();
  });
});
