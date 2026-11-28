import type { LetterTone } from '@/lib/ai/contract';
import { aiRoute, record, text } from '@/lib/server/http';
import { coverLetter, parseResume } from '@/lib/server/writer';

export const runtime = 'nodejs';
export const maxDuration = 60;

const TONES: LetterTone[] = ['direct', 'warm', 'brief'];

export const POST = aiRoute(
  body => {
    const b = record(body, 'Request');
    return {
      resume: parseResume(b.resume),
      jobDescription: text(b.jobDescription, 'Job description', 12000),
      company: text(b.company, 'Company', 160),
      recipient: text(b.recipient, 'Recipient', 160),
      tone: TONES.includes(b.tone as LetterTone) ? (b.tone as LetterTone) : 'direct',
    };
  },
  coverLetter,
);
