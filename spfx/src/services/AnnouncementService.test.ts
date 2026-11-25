jest.mock('./sp');

import { AnnouncementService } from './AnnouncementService';
import { ServiceError } from './ServiceError';

const { mockSPResult, mockSPError } = jest.requireMock<typeof import('./__mocks__/sp')>('./sp');

const LIST = 'BCT News & Announcements';

describe('AnnouncementService.getFeatured', () => {
  const service = new AnnouncementService(LIST);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('queries the configured list for Featured records, newest first, with only the needed fields', async () => {
    const chain = mockSPResult([]);

    await service.getFeatured(3);

    expect(chain.getByTitle).toHaveBeenCalledWith(LIST);
    expect(chain.select).toHaveBeenCalledWith(
      'Id', 'Title', 'Category', 'Description', 'Featured', 'Link', 'ImageURL', 'Created', 'Author/Title'
    );
    expect(chain.expand).toHaveBeenCalledWith('Author');
    expect(chain.filter).toHaveBeenCalledWith('Featured eq 1');
    expect(chain.orderBy).toHaveBeenCalledWith('Created', false);
    expect(chain.top).toHaveBeenCalledWith(3);
    expect(chain).toHaveBeenCalledTimes(1);
  });

  it('maps a full list item to the model', async () => {
    mockSPResult([
      {
        Id: 12,
        Title: 'Salary transfer',
        Category: 'Salary',
        Description: 'Salaries are transferred today.',
        Featured: true,
        Link: { Url: 'https://forms.office.com/r/abc', Description: 'Form' },
        ImageURL: { Url: 'https://cdn.example.org/salary.png', Description: '' },
        Created: '2026-05-13T13:47:00Z',
        Author: { Title: 'Omar Nafie' }
      }
    ]);

    const [item] = await service.getFeatured(3);

    expect(item).toEqual({
      id: 12,
      title: 'Salary transfer',
      category: 'Salary',
      description: 'Salaries are transferred today.',
      featured: true,
      link: 'https://forms.office.com/r/abc',
      imageUrl: 'https://cdn.example.org/salary.png',
      createdBy: 'Omar Nafie',
      created: new Date('2026-05-13T13:47:00Z')
    });
  });

  it('maps empty optional columns to undefined or empty strings', async () => {
    mockSPResult([
      {
        Id: 13,
        Title: 'No extras',
        Category: null,
        Description: null,
        Featured: null,
        Link: null,
        ImageURL: { Url: '   ' },
        Created: '2026-05-14T08:00:00Z',
        Author: null
      }
    ]);

    const [item] = await service.getFeatured(3);

    expect(item).toMatchObject({
      category: '',
      description: '',
      featured: false,
      link: undefined,
      imageUrl: undefined,
      createdBy: ''
    });
  });

  it.each([0, -1])('returns [] without calling SharePoint when maxItems is %p', async (maxItems) => {
    const chain = mockSPResult([{ Id: 1, Title: 'Should not be read', Created: '2026-05-13T13:47:00Z' }]);

    await expect(service.getFeatured(maxItems)).resolves.toEqual([]);
    expect(chain).not.toHaveBeenCalled();
    expect(chain.top).not.toHaveBeenCalled();
  });

  it('returns an empty array when no record is Featured', async () => {
    mockSPResult([]);

    await expect(service.getFeatured(3)).resolves.toEqual([]);
  });

  it('throws ListNotFound with the provisioning message when the list does not exist', async () => {
    mockSPError({ status: 404, message: 'List does not exist' });

    const error = await service.getFeatured(3).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ServiceError);
    expect(error).toMatchObject({ kind: 'ListNotFound', listTitle: LIST });
    expect((error as Error).message).toBe(`List ${LIST} not found. Run the provisioning script.`);
  });

  it('throws Unknown when a column is missing (400)', async () => {
    mockSPError({ status: 400, message: "Column 'Featured' does not exist" });

    await expect(service.getFeatured(3)).rejects.toMatchObject({ kind: 'Unknown', status: 400 });
  });

  it('throws AccessDenied when the user cannot read the list', async () => {
    mockSPError({ status: 403, message: 'Forbidden' });

    await expect(service.getFeatured(3)).rejects.toMatchObject({ kind: 'AccessDenied' });
  });
});
