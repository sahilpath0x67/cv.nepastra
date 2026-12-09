export type TemplateId =
  | 'standard' | 'executive' | 'compact' | 'technical'
  | 'modern' | 'graduate' | 'split'
  | 'aurora' | 'pastel' | 'bold'
  | 'photo' | 'sidebar' | 'spotlight';
export type FontId = 'serif' | 'sans' | 'garamond' | 'figtree';
export type SizeId = 'sm' | 'md' | 'lg';
/** Language the resume is written in. Sets the printed section headings and the language AI drafts use. Separate from the app's interface language. */
export type ResumeLang = 'en' | 'ne' | 'hi';

export interface Design {
  template: TemplateId;
  accent: string;
  font: FontId;
  size: SizeId;
  /** Missing in resumes saved before this setting existed; treat as English. */
  lang?: ResumeLang;
}

export interface Profile {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  website: string;
  /** Small JPEG data URL (resized on upload). */
  photo: string;
  summary: string;
}

export interface ExperienceEntry {
  id: string;
  role: string;
  org: string;
  location: string;
  start: string;
  end: string;
  /** One bullet per line. */
  bullets: string;
}

export interface EducationEntry {
  id: string;
  degree: string;
  school: string;
  location: string;
  start: string;
  end: string;
  /** Optional extra lines: GPA, honours, relevant coursework. */
  details: string;
}

export interface ProjectEntry {
  id: string;
  name: string;
  link: string;
  /** One bullet per line. */
  bullets: string;
}

export interface ResumeDoc {
  version: 2;
  id: string;
  /** Label for the user's own library, not printed. */
  label: string;
  updatedAt: number;
  design: Design;
  profile: Profile;
  experience: ExperienceEntry[];
  education: EducationEntry[];
  projects: ProjectEntry[];
  /** Comma separated, or one "Group: a, b, c" per line. */
  skills: string;
  languages: string;
  /** One per line. */
  certifications: string;
  interests: string;
}

export type EntryKind = 'experience' | 'education' | 'projects';
