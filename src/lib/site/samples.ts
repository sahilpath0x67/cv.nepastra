import { emptyDoc, sampleDoc } from '@/lib/resume/model';
import type { Design, ResumeDoc, TemplateId } from '@/lib/resume/types';

/*
 * Example resumes for the public pages. Fictional people, example.com
 * addresses and placeholder phone numbers; rendered decoratively, so none of
 * it is linked or indexed as headings. Ids are fixed so server renders are
 * stable.
 */

function accountant(): ResumeDoc {
  return {
    ...emptyDoc(),
    id: 'sample-accountant',
    label: 'Sample: accountant',
    profile: {
      name: 'Sujata Karki',
      title: 'Senior Accountant',
      email: 'sujata.karki@example.com',
      phone: '+977 98XX XXX XXX',
      location: 'Pokhara, Nepal',
      linkedin: 'linkedin.com/in/sujata-example',
      website: '',
      photo: '',
      summary:
        'Chartered accountant with seven years in manufacturing and agri-business finance. Runs month-end close, VAT and TDS filing and audit preparation, and builds the Excel models management uses for budgeting.',
    },
    experience: [
      {
        id: 'acc-exp-1',
        role: 'Senior Accountant',
        org: 'Himal Agro Industries',
        location: 'Pokhara',
        start: 'Apr 2021',
        end: 'Present',
        bullets: [
          'Close the books in 5 working days, down from 12, by standardising journal templates and reconciliations',
          'File monthly VAT and TDS returns for three entities with no late penalties since 2021',
          'Prepared schedules for two statutory audits that finished with no material findings',
          'Built the Excel budget model the board uses for quarterly forecasts',
        ].join('\n'),
      },
      {
        id: 'acc-exp-2',
        role: 'Accountant',
        org: 'Fewa Traders Pvt. Ltd.',
        location: 'Pokhara',
        start: 'Jan 2018',
        end: 'Mar 2021',
        bullets: [
          'Moved invoicing and stock records from paper registers to Tally ERP 9',
          'Reconciled four bank accounts weekly and cleared all unexplained differences within six months',
        ].join('\n'),
      },
    ],
    education: [
      { id: 'acc-edu-1', degree: 'Chartered Accountancy (CA)', school: 'Institute of Chartered Accountants of Nepal', location: '', start: '2014', end: '2019', details: '' },
      { id: 'acc-edu-2', degree: 'Bachelor of Business Studies', school: 'Prithvi Narayan Campus', location: 'Pokhara', start: '2010', end: '2014', details: '' },
    ],
    projects: [],
    skills: 'Accounting: NFRS, VAT, TDS, payroll, audit preparation\nTools: Tally ERP 9, Excel (Power Query, pivot tables), QuickBooks',
    languages: 'Nepali (native), English (fluent), Hindi (good)',
    certifications: 'Member, Institute of Chartered Accountants of Nepal (2019)',
    interests: '',
  };
}

function graduate(): ResumeDoc {
  return {
    ...emptyDoc(),
    id: 'sample-graduate',
    label: 'Sample: graduate',
    profile: {
      name: 'Bikash Tamang',
      title: 'Junior Data Analyst',
      email: 'bikash.tamang@example.com',
      phone: '+977 98XX XXX XXX',
      location: 'Kathmandu, Nepal',
      linkedin: 'linkedin.com/in/bikash-example',
      website: 'github.com/bikash-example',
      photo: '',
      summary:
        'Recent BSc CSIT graduate who turns messy spreadsheets into clear dashboards. Uses SQL, Python and Power BI from coursework, an internship and two public projects.',
    },
    experience: [
      {
        id: 'grad-exp-1',
        role: 'Data Analyst Intern',
        org: 'Bagmati Retail Pvt. Ltd.',
        location: 'Kathmandu',
        start: 'Jun 2025',
        end: 'Nov 2025',
        bullets: [
          'Built a Power BI sales dashboard for 18 outlets that store managers check every morning',
          'Wrote SQL queries that replaced a weekly copy-paste report, saving the finance team about 4 hours a week',
          'Cleaned three years of supplier data and documented each fix for the next analyst',
        ].join('\n'),
      },
    ],
    education: [
      {
        id: 'grad-edu-1',
        degree: 'BSc Computer Science and IT',
        school: 'Tribhuvan University, Amrit Campus',
        location: 'Kathmandu',
        start: '2021',
        end: '2025',
        details: 'Final project: vegetable price forecasting for Kalimati market\nCoursework: databases, statistics, data mining',
      },
    ],
    projects: [
      {
        id: 'grad-proj-1',
        name: 'Kalimati price tracker',
        link: 'github.com/bikash-example/kalimati',
        bullets: 'Collects daily vegetable prices and charts three years of trends on a public dashboard',
      },
      {
        id: 'grad-proj-2',
        name: 'Bus route finder',
        link: '',
        bullets: 'Map of Kathmandu Valley bus routes built with volunteers from a college coding club',
      },
    ],
    skills: 'Data: SQL, Python (pandas), Excel\nVisualisation: Power BI, Matplotlib',
    languages: 'Nepali, English, Tamang',
    certifications: '',
    interests: '',
  };
}

function engineer(): ResumeDoc {
  return { ...sampleDoc(), id: 'sample-engineer' };
}

const PEOPLE = { engineer, accountant, graduate } as const;
export type Persona = keyof typeof PEOPLE;

/** Which example person and accent each template is shown with. */
export const SHOWCASE: Record<TemplateId, { person: Persona; accent: string }> = {
  standard: { person: 'engineer', accent: '#1d4ed8' },
  modern: { person: 'accountant', accent: '#0f766e' },
  technical: { person: 'graduate', accent: '#334155' },
  executive: { person: 'accountant', accent: '#111827' },
  graduate: { person: 'graduate', accent: '#1d4ed8' },
  split: { person: 'engineer', accent: '#9f1239' },
  compact: { person: 'engineer', accent: '#334155' },
  banner: { person: 'accountant', accent: '#1d4ed8' },
  bold: { person: 'graduate', accent: '#7c2d12' },
  photo: { person: 'accountant', accent: '#0f766e' },
  timeline: { person: 'engineer', accent: '#1d4ed8' },
  sidebar: { person: 'graduate', accent: '#0f766e' },
};

export function sampleFor(template: TemplateId, design: Partial<Design> = {}): ResumeDoc {
  const { person, accent } = SHOWCASE[template];
  const doc = PEOPLE[person]();
  return { ...doc, design: { ...doc.design, template, accent, ...design } };
}
