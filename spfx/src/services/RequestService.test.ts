jest.mock('./sp');

import { getRequestsByStatus } from './RequestService';

// Take the helpers from the mocked module itself, so they control the same getSP the service uses.
const { mockSPResult, mockSPError } = jest.requireMock<typeof import('./__mocks__/sp')>('./sp');

describe('getRequestsByStatus', () => {
  it('queries the list with select, expand, filter and top', async () => {
    const chain = mockSPResult([]);

    await getRequestsByStatus('Requests', 'Submitted', 25);

    expect(chain.getByTitle).toHaveBeenCalledWith('Requests');
    expect(chain.select).toHaveBeenCalledWith('Id', 'Title', 'Status', 'Requester/Title');
    expect(chain.expand).toHaveBeenCalledWith('Requester');
    expect(chain.filter).toHaveBeenCalledWith("Status eq 'Submitted'");
    expect(chain.top).toHaveBeenCalledWith(25);
    expect(chain).toHaveBeenCalledTimes(1);
  });

  it('uses a default page size of 50', async () => {
    const chain = mockSPResult([]);

    await getRequestsByStatus('Requests', 'Draft');

    expect(chain.top).toHaveBeenCalledWith(50);
  });

  it('maps list items to the model', async () => {
    mockSPResult([
      { Id: 7, Title: 'Laptop', Status: 'Submitted', Requester: { Title: 'Alex Doe' } },
      { Id: 8, Title: 'Chair', Status: 'Submitted' }
    ]);

    const result = await getRequestsByStatus('Requests', 'Submitted');

    expect(result).toEqual([
      { id: 7, title: 'Laptop', status: 'Submitted', requesterName: 'Alex Doe' },
      { id: 8, title: 'Chair', status: 'Submitted', requesterName: '' }
    ]);
  });

  it('returns an empty array when the list has no matching items', async () => {
    mockSPResult([]);

    await expect(getRequestsByStatus('Requests', 'Closed')).resolves.toEqual([]);
  });

  it('rejects with a readable error when the call fails', async () => {
    mockSPError(new Error('403 Forbidden'));

    await expect(getRequestsByStatus('Requests', 'Submitted')).rejects.toThrow(
      'Could not load requests from "Requests": 403 Forbidden'
    );
  });
});
