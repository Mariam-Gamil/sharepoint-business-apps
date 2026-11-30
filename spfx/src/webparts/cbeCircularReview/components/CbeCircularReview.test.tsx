import * as React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import CbeCircularReview from './CbeCircularReview';
import { ServiceError } from '../../../services/ServiceError';
import { circular, counts, fakeService, page } from './__tests__/fixtures';

const LIBRARY = 'CBE Regulations';
const ARABIC = 'تعميم بشأن كفاية رأس المال';

const openFirst = async (title = ARABIC): Promise<void> => {
  fireEvent.click(await screen.findByRole('button', { name: `Open details of ${title}` }));
  await screen.findByRole('heading', { name: title });
};

describe('CbeCircularReview: list', () => {
  it('loads the Awaiting review tab first with counts', async () => {
    const service = fakeService();

    render(<CbeCircularReview service={service} pageSize={30} />);

    expect(await screen.findByText(ARABIC)).toBeInTheDocument();
    expect(service.getPage).toHaveBeenCalledWith('Awaiting review', 30);
    expect(await screen.findByRole('tab', { name: 'Awaiting review (2)' })).toBeInTheDocument();
    expect(service.canEditItems).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state', async () => {
    render(<CbeCircularReview service={fakeService([])} pageSize={30} />);

    expect(await screen.findByText('No circulars awaiting review')).toBeInTheDocument();
  });

  it('shows the missing-library message from the service', async () => {
    const service = fakeService();
    service.getPage.mockRejectedValue(
      new ServiceError('ListNotFound', LIBRARY, 'List CBE Regulations not found. Run the provisioning script.', 404)
    );

    render(<CbeCircularReview service={service} pageSize={30} />);

    expect(await screen.findByText('List CBE Regulations not found. Run the provisioning script.')).toBeInTheDocument();
  });

  it('shows a generic error for other failures', async () => {
    const service = fakeService();
    service.getPage.mockRejectedValue(new Error('boom'));

    render(<CbeCircularReview service={service} pageSize={30} />);

    expect(await screen.findByText('Could not load the circulars. Try again later.')).toBeInTheDocument();
  });

  it('still works when counts fail', async () => {
    const service = fakeService();
    service.getCounts.mockRejectedValue(new Error('boom'));

    render(<CbeCircularReview service={service} pageSize={30} />);

    expect(await screen.findByText(ARABIC)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Awaiting review' })).toBeInTheDocument();
  });

  it('asks for a library title when there is no service', () => {
    render(<CbeCircularReview pageSize={30} />);

    expect(screen.getByRole('status')).toHaveTextContent('Set the library title in the web part properties.');
  });

  it('loads another tab when it is selected', async () => {
    const service = fakeService();
    render(<CbeCircularReview service={service} pageSize={10} />);
    await screen.findByText(ARABIC);

    service.getPage.mockResolvedValueOnce(page([circular({ id: 50, title: 'Approved one', status: 'Approved' })]));
    fireEvent.click(await screen.findByRole('tab', { name: 'Approved (1)' }));

    expect(await screen.findByText('Approved one')).toBeInTheDocument();
    expect(service.getPage).toHaveBeenLastCalledWith('Approved', 10);
  });

  it('filters the loaded circulars with the search box', async () => {
    render(<CbeCircularReview service={fakeService([circular(), circular({ id: 42, title: 'Liquidity rules', summary: 'Cash' })])} pageSize={30} />);
    await screen.findByText('Liquidity rules');

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'liquid' } });

    expect(screen.getByText('Liquidity rules')).toBeInTheDocument();
    expect(screen.queryByText(ARABIC)).toBeNull();
  });

  it('pages forward and back, reusing loaded pages', async () => {
    const second = page([circular({ id: 2, title: 'Second page item' })]);
    const next = jest.fn(() => Promise.resolve(second));
    const service = fakeService();
    service.getPage.mockResolvedValue(page([circular({ id: 1, title: 'First page item' })], next));

    render(<CbeCircularReview service={service} pageSize={1} />);
    await screen.findByText('First page item');

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('Second page item')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(await screen.findByText('First page item')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('Second page item')).toBeInTheDocument();

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('shows an error when the next page fails', async () => {
    const service = fakeService();
    service.getPage.mockResolvedValue(page([circular({ id: 1, title: 'First page item' })], () => Promise.reject(new Error('x'))));

    render(<CbeCircularReview service={service} pageSize={1} />);
    await screen.findByText('First page item');
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));

    expect(await screen.findByText('Could not load the circulars. Try again later.')).toBeInTheDocument();
  });
});

describe('CbeCircularReview: decisions', () => {
  it('opens a fresh copy of the circular in the details', async () => {
    const service = fakeService();
    render(<CbeCircularReview service={service} pageSize={30} />);

    await openFirst();

    expect(service.getCircular).toHaveBeenCalledWith(41);
  });

  it('shows a details load error', async () => {
    const service = fakeService();
    service.getCircular.mockRejectedValue(new Error('x'));
    render(<CbeCircularReview service={service} pageSize={30} />);

    fireEvent.click(await screen.findByRole('button', { name: `Open details of ${ARABIC}` }));

    expect(await screen.findByText('Could not load the circulars. Try again later.')).toBeInTheDocument();
  });

  it('approves with the ETag, closes the details, shows success and refreshes the list and counts', async () => {
    const service = fakeService();
    render(<CbeCircularReview service={service} pageSize={30} />);
    await openFirst();

    fireEvent.click(screen.getByRole('checkbox', { name: 'IT' }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Approve' }));

    expect(await screen.findByText('Circular approved. The teams will be notified.')).toBeInTheDocument();
    expect(service.approve).toHaveBeenCalledWith(41, '"3"', ['Compliance', 'IT'], '');
    await waitFor(() => expect(screen.queryByText(ARABIC, { selector: 'h3' })).toBeNull());
    await waitFor(() => expect(service.getPage).toHaveBeenCalledTimes(2));
    expect(service.getCounts).toHaveBeenCalledTimes(2);
  });

  it('rejects with the note', async () => {
    const service = fakeService();
    render(<CbeCircularReview service={service} pageSize={30} />);
    await openFirst();

    fireEvent.change(screen.getByRole('textbox', { name: 'Review note' }), { target: { value: 'Not for us' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Reject' }));

    expect(await screen.findByText('Circular rejected.')).toBeInTheDocument();
    expect(service.reject).toHaveBeenCalledWith(41, '"3"', 'Not for us');
  });

  it('shows who already reviewed it on a conflict, refreshes, and makes the details read-only', async () => {
    const service = fakeService();
    service.approve.mockRejectedValue(
      new ServiceError('Conflict', LIBRARY, 'changed', 412, { reviewedBy: 'Mona Adel', currentStatus: 'Approved' })
    );
    render(<CbeCircularReview service={service} pageSize={30} />);
    await openFirst();
    service.getCircular.mockResolvedValueOnce(circular({ status: 'Approved', reviewedBy: 'Mona Adel', etag: '"4"' }));

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Approve' }));

    expect(await screen.findByText('This circular was already reviewed by Mona Adel. The list has been refreshed.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull());
    expect(screen.getByText('Mona Adel')).toBeInTheDocument();
    expect(service.getCircular).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(service.getPage).toHaveBeenCalledTimes(2));
    expect(service.approve).toHaveBeenCalledTimes(1);
  });

  it('reloads a circular that changed but is still awaiting review', async () => {
    const service = fakeService();
    service.reject.mockRejectedValue(new ServiceError('Conflict', LIBRARY, 'changed', 412, { currentStatus: 'Awaiting review' }));
    render(<CbeCircularReview service={service} pageSize={30} />);
    await openFirst();

    fireEvent.change(screen.getByRole('textbox', { name: 'Review note' }), { target: { value: 'No' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Reject' }));

    expect(await screen.findByText('This circular changed and was reloaded. Check it and decide again.')).toBeInTheDocument();
  });

  it('keeps the details open with an error when saving fails', async () => {
    const service = fakeService();
    service.approve.mockRejectedValue(new ServiceError('AccessDenied', LIBRARY, 'denied', 403));
    render(<CbeCircularReview service={service} pageSize={30} />);
    await openFirst();

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Approve' }));

    expect(await screen.findByText("You don't have permission to review circulars in this library.")).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: ARABIC })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
  });

  it('shows a generic save error', async () => {
    const service = fakeService();
    service.reject.mockRejectedValue(new Error('network'));
    render(<CbeCircularReview service={service} pageSize={30} />);
    await openFirst();

    fireEvent.change(screen.getByRole('textbox', { name: 'Review note' }), { target: { value: 'No' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Reject' }));

    expect(await screen.findByText('Could not save your decision. Try again later.')).toBeInTheDocument();
  });

  it('hides decision controls for a read-only user', async () => {
    const service = fakeService();
    service.canEditItems.mockResolvedValue(false);
    render(<CbeCircularReview service={service} pageSize={30} />);
    await act(async () => {
      await Promise.resolve();
    });

    await openFirst();

    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull();
  });

  it('treats a failed permission check as read-only', async () => {
    const service = fakeService();
    service.canEditItems.mockRejectedValue(new Error('x'));
    render(<CbeCircularReview service={service} pageSize={30} />);

    await openFirst();

    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });

  it('closes the details', async () => {
    render(<CbeCircularReview service={fakeService()} pageSize={30} />);
    await openFirst();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(screen.queryByText(ARABIC, { selector: 'h3' })).toBeNull());
  });

  it('uses the given counts after a decision', async () => {
    const service = fakeService();
    service.getCounts.mockResolvedValueOnce(counts()).mockResolvedValueOnce(counts({ 'Awaiting review': 1, Approved: 2 }));
    render(<CbeCircularReview service={service} pageSize={30} />);
    await openFirst();

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Approve' }));

    expect(await screen.findByRole('tab', { name: 'Approved (2)' })).toBeInTheDocument();
  });
});
