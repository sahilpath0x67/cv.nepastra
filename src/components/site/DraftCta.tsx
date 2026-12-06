'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';

/** Same key as useWorkspace. Only read here, never written. */
const WORKSPACE_KEY = 'nepastra-cv:v2';

/** True when this browser already holds a resume with some content in it. */
function hasDraft(): boolean {
  try {
    const raw = localStorage.getItem(WORKSPACE_KEY);
    if (!raw) return false;
    const doc = (JSON.parse(raw) as { doc?: { profile?: Record<string, unknown>; experience?: unknown[] } }).doc;
    const p = doc?.profile ?? {};
    return ['name', 'title', 'email', 'summary'].some(k => typeof p[k] === 'string' && (p[k] as string).trim().length > 0);
  } catch {
    return false;
  }
}

/**
 * The main call to action. Server-rendered with the first-visit label (what
 * search engines and new visitors see); returning visitors with a draft in
 * this browser get "Continue my resume" after hydration.
 */
export function DraftCta({ href, label, continueLabel, className, children }: {
  href: string;
  label: string;
  continueLabel: string;
  className?: string;
  children?: ReactNode;
}) {
  const [draft, setDraft] = useState(false);
  useEffect(() => setDraft(hasDraft()), []);
  return (
    <Link href={href} className={className}>
      {draft ? continueLabel : label}
      {children}
    </Link>
  );
}
