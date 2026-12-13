/**
 * Built-in game content (research R10). Used when the page editor leaves the settings empty or invalid
 * (data-model.md Settings.words and Settings.pairs). General workplace and technology terms only.
 */

export const DEFAULT_WORDS: string[] = [
  'MEETING', 'PROJECT', 'NETWORK', 'DATABASE', 'CALENDAR', 'BUDGET',
  'TEAMWORK', 'DEADLINE', 'PROGRESS', 'SOFTWARE', 'LAPTOP', 'PRINTER',
  'REPORT', 'PLANNING', 'TRAINING', 'SECURITY', 'BACKUP', 'PASSWORD',
  'FEEDBACK', 'STRATEGY', 'QUALITY', 'CUSTOMER', 'MESSAGE', 'DOCUMENT'
];

export const DEFAULT_PAIRS_TEXT: string = [
  'HR | Human Resources',
  'IT | Information Technology',
  'API | Application Programming Interface',
  'CRM | Customer Relationship Management',
  'ERP | Enterprise Resource Planning',
  'KPI | Key Performance Indicator',
  'SLA | Service Level Agreement',
  'VPN | Virtual Private Network',
  'SSO | Single Sign-On',
  'FAQ | Frequently Asked Questions',
  'ROI | Return on Investment',
  'UX | User Experience'
].join('\n');
