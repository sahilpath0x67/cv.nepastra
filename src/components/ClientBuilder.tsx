'use client';

import dynamic from 'next/dynamic';

// The builder reads localStorage and portals into <body>, so it renders on the client only.
// The placeholder mirrors the shell (top bar, rail, editor, desk) so nothing jumps when it loads.
const Builder = dynamic(() => import('./Builder'), {
  ssr: false,
  loading: () => (
    <div className="app app-loading" aria-busy="true">
      <div className="topbar"><span className="skeleton skeleton-brand" /><span className="skeleton skeleton-title" /></div>
      <div className="workspace">
        <div className="rail" />
        <div className="editor"><div className="editor-body"><span className="skeleton skeleton-block" /><span className="skeleton skeleton-block" /></div></div>
        <div />
        <div className="side" />
      </div>
    </div>
  ),
});

export default function ClientBuilder() {
  return <Builder />;
}
