jest.mock('./sp');

import { Logger } from '@pnp/logging';
import { RequestService } from './RequestService';
import { ServiceError } from './ServiceError';

// Take the helpers from the mocked module itself, so they control the same getSP the service uses.
const { mockSPResult, mockSPError } = jest.requireMock<typeof import('./__mocks__/sp')>('./sp');

describe('RequestService.getByStatus', () => {
  const service = new RequestService('Requests');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('queries the list title from the constructor with select, expand, filter and top', async () => {
    const chain = mockSPResult([]);

    await service.getByStatus('Submitted', 25);

    expect(chain.getByTitle).toHaveBeenCalledWith('Requests');
    expect(chain.select).toHaveBeenCalledWith('Id', 'Title', 'Status', 'Requester/Title');
    expect(chain.expand).toHaveBeenCalledWith('Requester');
    expect(chain.filter).toHaveBeenCalledWith("Status eq 'Submitted'");
    expect(chain.top).toHaveBeenCalledWith(25);
    expect(chain).toHaveBeenCalledTimes(1);
  });

  it('uses a default page size of 50', async () => {
    const chain = mockSPResult([]);

    await service.getByStatus('Draft');

    expect(chain.top).toHaveBeenCalledWith(50);
  });

  it('maps list items to the model', async () => {
    mockSPResult([
      { Id: 7, Title: 'Laptop', Status: 'Submitted', Requester: { Title: 'Alex Doe' } },
      { Id: 8, Title: 'Chair', Status: 'Submitted' }
    ]);

    const result = await service.getByStatus('Submitted');

    expect(result).toEqual([
      { id: 7, title: 'Laptop', status: 'Submitted', requesterName: 'Alex Doe' },
      { id: 8, title: 'Chair', status: 'Submitted', requesterName: '' }
    ]);
  });

  it('returns an empty array when the list has no matching items', async () => {
    mockSPResult([]);

    await expect(service.getByStatus('Closed')).resolves.toEqual([]);
  });

  it('throws a ListNotFound error with the provisioning message when the list is missing', async () => {
    mockSPError({ status: 404, message: 'List does not exist' });

    const error = await service.getByStatus('Submitted').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ServiceError);
    expect(error).toMatchObject({ kind: 'ListNotFound', listTitle: 'Requests', status: 404 });
    expect((error as Error).message).toBe('List Requests not found. Run the provisioning script.');
  });

  it('throws an AccessDenied error on 403', async () => {
    mockSPError({ status: 403, message: 'Forbidden' });

    await expect(service.getByStatus('Submitted')).rejects.toMatchObject({ kind: 'AccessDenied' });
  });

  it('throws an Unknown error on any other failure and logs it without item data', async () => {
    mockSPError(new Error('network down'));

    await expect(service.getByStatus('Submitted')).rejects.toMatchObject({ kind: 'Unknown', status: undefined });
    expect(Logger.write).toHaveBeenCalledTimes(1);
    expect((Logger.write as jest.Mock).mock.calls[0][0]).toBe(
      'RequestService.getByStatus failed on list "Requests" (status n/a)'
    );
  });
});
