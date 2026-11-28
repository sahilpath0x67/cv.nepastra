import type { MetadataRoute } from 'next';

const BASE = (process.env.NEXT_PUBLIC_URL || 'https://cv.nepastra.com').replace(/\/+$/, '');

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: BASE, changeFrequency: 'monthly', priority: 1 }];
}
