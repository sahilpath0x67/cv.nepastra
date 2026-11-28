'use client';

import dynamic from 'next/dynamic';

// The builder reads localStorage and portals into <body>, so it renders on the client only.
const Builder = dynamic(() => import('./Builder'), {
  ssr: false,
  loading: () => (
    <div className="app" aria-busy="true">
      <div className="topbar" />
      <div />
    </div>
  ),
});

export default function ClientBuilder() {
  return <Builder />;
}
