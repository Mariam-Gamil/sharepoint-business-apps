import * as React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Announcements from './Announcements';
import type { IAnnouncementsProps } from './IAnnouncementsProps';
import type { IAnnouncement, IAnnouncementService } from '../../../models/IAnnouncement';
import { ServiceError } from '../../../services/ServiceError';
import { DEFAULT_ANNOUNCEMENT_IMAGE } from './defaultImage';

const LIST = 'BCT News & Announcements';

const item = (id: number, overrides: Partial<IAnnouncement> = {}): IAnnouncement => ({
  id,
  title: `Announcement ${id}`,
  category: 'News',
  description: `Description ${id}`,
  featured: true,
  createdBy: 'Omar Nafie',
  created: new Date(2026, 4, 10 + id, 16, 47),
  ...overrides
});

const fakeService = (result: Promise<IAnnouncement[]>): IAnnouncementService & { getFeatured: jest.Mock } => ({
  getFeatured: jest.fn(() => result)
});

const renderComponent = (overrides: Partial<IAnnouncementsProps> = {}): ReturnType<typeof render> =>
  render(
    <Announcements
      widgetTitle="Announcement"
      viewAllUrl=""
      listTitle={LIST}
      isEditMode={false}
      maxItems={3}
      service={fakeService(Promise.resolve([]))}
      {...overrides}
    />
  );

describe('Announcements component', () => {
  it('renders the Widget Title and the cards with every field', async () => {
    const service = fakeService(Promise.resolve([item(3, { link: 'https://forms.office.com/r/abc' }), item(2)]));

    renderComponent({ service });

    expect(screen.getByRole('heading', { level: 2, name: 'Announcement' })).toBeInTheDocument();
    const cards = await screen.findAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(service.getFeatured).toHaveBeenCalledWith(3);

    const first = within(cards[0]);
    expect(first.getByText('Announcement 3')).toBeInTheDocument();
    expect(first.getByText('News')).toBeInTheDocument();
    expect(first.getByText('Description 3')).toBeInTheDocument();
    expect(first.getByText('Omar Nafie')).toBeInTheDocument();
    expect(first.getByText('May 13, 2026 | 04:47 PM', { exact: false })).toBeInTheDocument();
  });

  it('shows at most maxItems cards, newest first', async () => {
    const service = fakeService(Promise.resolve([item(1), item(4), item(2), item(3)]));

    renderComponent({ service });

    const titles = (await screen.findAllByRole('heading', { level: 3 })).map((h) => h.textContent);
    expect(titles).toEqual(['Announcement 4', 'Announcement 3', 'Announcement 2']);
  });

  it('makes only the Title a link that opens Link in a new tab', async () => {
    renderComponent({ service: fakeService(Promise.resolve([item(1, { link: 'https://example.org/page' })])) });

    const link = await screen.findByRole('link', { name: 'Announcement 1' });
    expect(link).toHaveAttribute('href', 'https://example.org/page');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('does not make the Title clickable when Link is empty', async () => {
    renderComponent({ service: fakeService(Promise.resolve([item(1)])) });

    await screen.findByText('Announcement 1');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows the default image when Image URL is empty, and after an image fails to load', async () => {
    renderComponent({
      service: fakeService(Promise.resolve([item(2, { imageUrl: 'https://img.example.org/broken.png' }), item(1)]))
    });

    const cards = await screen.findAllByRole('article');
    const broken = cards[0].querySelector('img') as HTMLImageElement;
    const empty = cards[1].querySelector('img') as HTMLImageElement;

    expect(empty.getAttribute('src')).toBe(DEFAULT_ANNOUNCEMENT_IMAGE);
    expect(broken.getAttribute('src')).toBe('https://img.example.org/broken.png');

    fireEvent.error(broken);

    expect(broken.getAttribute('src')).toBe(DEFAULT_ANNOUNCEMENT_IMAGE);
  });

  it('shows no Category text when the Category is blank', async () => {
    renderComponent({ service: fakeService(Promise.resolve([item(1, { category: '' })])) });

    const card = await screen.findByRole('article');
    expect(within(card).queryByText('News')).not.toBeInTheDocument();
  });

  it('shows "No items found" when no record is Featured', async () => {
    renderComponent({ service: fakeService(Promise.resolve([])) });

    expect(await screen.findByRole('status')).toHaveTextContent('No items found');
    expect(screen.getByRole('heading', { level: 2, name: 'Announcement' })).toBeInTheDocument();
  });

  it('shows a loading state while the data is read', () => {
    renderComponent({ service: fakeService(new Promise<IAnnouncement[]>(() => undefined)) });

    expect(screen.getByText('Loading announcements')).toBeInTheDocument();
  });

  describe('error states', () => {
    it('shows "No items found" to everyone in view mode when the list is not found', async () => {
      const error = new ServiceError('ListNotFound', LIST, 'not found', 404);
      renderComponent({ service: fakeService(Promise.reject(error)), isEditMode: false });

      expect(await screen.findByRole('status')).toHaveTextContent('No items found');
    });

    it('tells admins in edit mode which list was not found', async () => {
      const error = new ServiceError('ListNotFound', LIST, 'not found', 404);
      renderComponent({ service: fakeService(Promise.reject(error)), isEditMode: true });

      expect(await screen.findByRole('status')).toHaveTextContent(
        `List ${LIST} not found. Run the provisioning script.`
      );
    });

    it('shows "No items found" in edit mode when the load fails for another reason', async () => {
      renderComponent({ service: fakeService(Promise.reject(new Error('network'))), isEditMode: true });

      expect(await screen.findByRole('status')).toHaveTextContent('No items found');
    });

    it('asks admins in edit mode for a List Name when it is empty', async () => {
      renderComponent({ service: undefined, listTitle: '', isEditMode: true });

      expect(await screen.findByRole('status')).toHaveTextContent('Enter a List Name in the web part properties.');
    });

    it('shows "No items found" in view mode when List Name is empty', async () => {
      renderComponent({ service: undefined, listTitle: '', isEditMode: false });

      expect(await screen.findByRole('status')).toHaveTextContent('No items found');
    });
  });

  describe('View all button', () => {
    it('is shown when View All URL is set and opens it in the same tab', async () => {
      renderComponent({ viewAllUrl: 'https://portal.example.org/news' });

      const viewAll = screen.getByRole('link', { name: 'View all' });
      expect(viewAll).toHaveAttribute('href', 'https://portal.example.org/news');
      expect(viewAll).not.toHaveAttribute('target', '_blank');
      await waitFor(() => expect(screen.getByRole('status')).toBeInTheDocument());
    });

    it('is hidden when View All URL is empty', async () => {
      renderComponent({ viewAllUrl: '   ' });

      await waitFor(() => expect(screen.getByRole('status')).toBeInTheDocument());
      expect(screen.queryByRole('link', { name: 'View all' })).not.toBeInTheDocument();
    });
  });
});
