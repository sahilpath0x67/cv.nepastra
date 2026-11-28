import { aiRoute, record } from '@/lib/server/http';
import { parseResume, parseScope, polish } from '@/lib/server/writer';

export const runtime = 'nodejs';
export const maxDuration = 60;

export const POST = aiRoute(
  body => {
    const b = record(body, 'Request');
    return { resume: parseResume(b.resume), scope: parseScope(b.scope) };
  },
  ({ resume, scope }) => polish(resume, scope),
);
