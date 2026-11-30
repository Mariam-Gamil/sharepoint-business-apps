import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PeopleShare from './PeopleShare';
import type { IPeopleShareProps } from './IPeopleShareProps';
import { DEFAULT_PEOPLE_SHARE_BACKGROUND } from './defaultBackground';

const LINK = 'https://intranet/Employees/Pages/advanced-People-Search.aspx';
const TITLE = 'People Share';
const DESCRIPTION =
  'Speak up and share your ideas, suggestions or concerns through People Share that gives you the freedom and anonymity.';

const renderComponent = (overrides: Partial<IPeopleShareProps> = {}): ReturnType<typeof render> =>
  render(
    <PeopleShare
      title={TITLE}
      description={DESCRIPTION}
      submitLabel="Submit"
      opensInNewTabText="(opens in a new tab)"
      destinationUrl={LINK}
      backgroundImageUrl=""
      defaultBackgroundSrc={DEFAULT_PEOPLE_SHARE_BACKGROUND}
      {...overrides}
    />
  );

/** The decorative image is hidden from assistive technology, so find it in the DOM directly. */
const backgroundImage = (container: HTMLElement): HTMLImageElement => {
  const img = container.querySelector('img');
  if (!img) throw new Error('background image not rendered');
  return img;
};

describe('PeopleShare - User Story 1', () => {
  it('renders the fixed title, description and Submit label (C-01)', () => {
    renderComponent();

    expect(screen.getByRole('heading', { name: TITLE })).toBeInTheDocument();
    expect(screen.getByText(DESCRIPTION)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Submit' })).toBeInTheDocument();
  });

  it('is a region named by its title', () => {
    renderComponent();

    expect(screen.getByRole('region', { name: TITLE })).toBeInTheDocument();
  });

  it('opens the link in a new tab, safely (C-02)', () => {
    renderComponent();

    const link = screen.getByRole('link', { name: 'Submit' });
    expect(link).toHaveAttribute('href', LINK);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('can be reached with the keyboard (C-04)', async () => {
    renderComponent();

    await userEvent.tab();

    expect(screen.getByRole('link', { name: 'Submit' })).toHaveFocus();
  });

  it('tells screen reader users that it opens in a new tab (C-05)', () => {
    renderComponent();

    expect(screen.getByRole('link', { name: 'Submit' })).toHaveAccessibleDescription('(opens in a new tab)');
  });

  it('shows a decorative default background when no image is set (C-05, C-06)', () => {
    const { container } = renderComponent({ backgroundImageUrl: '' });

    const img = backgroundImage(container);
    expect(img).toHaveAttribute('src', DEFAULT_PEOPLE_SHARE_BACKGROUND);
    expect(img).toHaveAttribute('alt', '');
    expect(img).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('gives each instance its own description id', () => {
    renderComponent();
    renderComponent();

    const [first, second] = screen.getAllByRole('link', { name: 'Submit' });
    expect(first.getAttribute('aria-describedby')).not.toBe(second.getAttribute('aria-describedby'));
  });
});

describe('PeopleShare - User Story 2', () => {
  const IMAGE = 'https://contoso.sharepoint.com/sites/dev/SiteAssets/people.jpg';

  it('opens a link the page owner changed', () => {
    renderComponent({ destinationUrl: 'https://intranet/other' });

    expect(screen.getByRole('link', { name: 'Submit' })).toHaveAttribute('href', 'https://intranet/other');
  });

  it('hides Submit but keeps the text when the link is empty (empty state, C-03)', () => {
    renderComponent({ destinationUrl: '' });

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText('(opens in a new tab)')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: TITLE })).toBeInTheDocument();
    expect(screen.getByText(DESCRIPTION)).toBeInTheDocument();
  });

  it('hides Submit for an unsafe link (C-03)', () => {
    // Unsafe on purpose: checks that script links are not rendered.
    // eslint-disable-next-line no-script-url
    renderComponent({ destinationUrl: 'javascript:alert(1)' });

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('uses the page owner background image', () => {
    const { container } = renderComponent({ backgroundImageUrl: IMAGE });

    expect(backgroundImage(container)).toHaveAttribute('src', IMAGE);
  });

  it('falls back to the default image when the image fails to load (error state, C-07)', () => {
    const { container } = renderComponent({ backgroundImageUrl: IMAGE });

    fireEvent.error(backgroundImage(container));

    expect(backgroundImage(container)).toHaveAttribute('src', DEFAULT_PEOPLE_SHARE_BACKGROUND);
  });

  it('tries a new image again after a failure', () => {
    const { container, rerender } = renderComponent({ backgroundImageUrl: IMAGE });
    fireEvent.error(backgroundImage(container));

    const NEW_IMAGE = 'https://contoso.sharepoint.com/sites/dev/SiteAssets/team.jpg';
    rerender(
      <PeopleShare
        title={TITLE}
        description={DESCRIPTION}
        submitLabel="Submit"
        opensInNewTabText="(opens in a new tab)"
        destinationUrl={LINK}
        backgroundImageUrl={NEW_IMAGE}
        defaultBackgroundSrc={DEFAULT_PEOPLE_SHARE_BACKGROUND}
      />
    );

    expect(backgroundImage(container)).toHaveAttribute('src', NEW_IMAGE);
  });
});
