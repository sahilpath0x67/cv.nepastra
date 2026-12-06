import type { ResumeLang } from './types';

/**
 * Words printed on the resume itself, in the resume's language. These are
 * not interface strings: they follow the resume (design.lang), never the
 * app language, so switching the interface never changes the page.
 */
export interface ResumeWords {
  /** BCP 47 tag for the page's lang attribute and date formatting. */
  tag: string;
  summary: string;
  profile: string;
  experience: string;
  projects: string;
  education: string;
  skills: string;
  certifications: string;
  languages: string;
  interests: string;
  contact: string;
  /** Placeholders shown on screen only, never printed. */
  ghostName: string;
  ghostTitle: string;
  /** End date of an ongoing role. Recognised as "present" by the date checks (dates.ts). */
  present: string;
  /** Cover-letter frame. The body comes from the AI or the user. */
  greeting: (recipient: string) => string;
  signoff: string;
  /** Name of the language for the AI prompt. */
  promptName: string;
}

export const RESUME_WORDS: Record<ResumeLang, ResumeWords> = {
  en: {
    tag: 'en',
    summary: 'Summary', profile: 'Profile', experience: 'Experience', projects: 'Projects', education: 'Education',
    skills: 'Skills', certifications: 'Certifications', languages: 'Languages', interests: 'Interests', contact: 'Contact',
    ghostName: 'Your Name', ghostTitle: 'Target job title', present: 'Present',
    greeting: r => `Dear ${r || 'Hiring Manager'},`,
    signoff: 'Kind regards,',
    promptName: 'English',
  },
  ne: {
    tag: 'ne-NP',
    summary: 'सारांश', profile: 'परिचय', experience: 'कार्य अनुभव', projects: 'परियोजनाहरू', education: 'शिक्षा',
    skills: 'सीपहरू', certifications: 'प्रमाणपत्र तथा पुरस्कार', languages: 'भाषाहरू', interests: 'रुचिहरू', contact: 'सम्पर्क',
    ghostName: 'तपाईंको नाम', ghostTitle: 'लक्षित पद', present: 'हालसम्म',
    greeting: r => (r ? `आदरणीय ${r},` : 'आदरणीय महोदय/महोदया,'),
    signoff: 'भवदीय,',
    promptName: 'Nepali, in Devanagari script',
  },
  hi: {
    tag: 'hi-IN',
    summary: 'सारांश', profile: 'परिचय', experience: 'कार्य अनुभव', projects: 'प्रोजेक्ट', education: 'शिक्षा',
    skills: 'कौशल', certifications: 'प्रमाणपत्र और पुरस्कार', languages: 'भाषाएँ', interests: 'रुचियाँ', contact: 'संपर्क',
    ghostName: 'आपका नाम', ghostTitle: 'लक्षित पद', present: 'वर्तमान',
    greeting: r => (r ? `आदरणीय ${r},` : 'आदरणीय महोदय/महोदया,'),
    signoff: 'सादर,',
    promptName: 'Hindi, in Devanagari script',
  },
};

export const resumeWords = (lang: ResumeLang | undefined): ResumeWords => RESUME_WORDS[lang ?? 'en'] ?? RESUME_WORDS.en;
