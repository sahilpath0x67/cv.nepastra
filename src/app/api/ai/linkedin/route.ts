import { aiRoute } from '@/lib/server/http';
import { linkedIn, parseLinkedIn } from '@/lib/server/writer';

export const runtime = 'nodejs';
export const maxDuration = 60;

export const POST = aiRoute(parseLinkedIn, linkedIn);
