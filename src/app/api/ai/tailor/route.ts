import { aiRoute, record, text } from '@/lib/server/http';
import { parseResume, tailor } from '@/lib/server/writer';

export const runtime = 'nodejs';
export const maxDuration = 60;

export const POST = aiRoute(
  body => {
    const b = record(body, 'Request');
    return { resume: parseResume(b.resume), jobDescription: text(b.jobDescription, 'Job description', 12000, true) };
  },
  ({ resume, jobDescription }) => tailor(resume, jobDescription),
);
