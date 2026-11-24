export interface INewsItem {
  id: number;
  title: string;
  /** ISO date (yyyy-mm-dd) */
  date: string;
  summary: string;
}

// Static sample data. Replace with a SharePoint list source in a later issue.
export const newsItems: INewsItem[] = [
  {
    id: 1,
    title: 'New business apps portal is live',
    date: '2026-11-20',
    summary: 'The first web parts of the business apps solution are now available on the portal.'
  },
  {
    id: 2,
    title: 'Quarterly town hall on December 4',
    date: '2026-11-18',
    summary: 'Join leadership for updates on goals, results and next quarter priorities.'
  },
  {
    id: 3,
    title: 'Updated travel request process',
    date: '2026-11-12',
    summary: 'Travel requests now go through a single approval step. See the policy page for details.'
  },
  {
    id: 4,
    title: 'Welcome to our new team members',
    date: '2026-11-05',
    summary: 'Please give a warm welcome to the colleagues who joined us this month.'
  }
];
