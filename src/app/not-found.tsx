import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="empty" style={{ paddingTop: '20vh' }}>
      <h3>Page not found</h3>
      <p style={{ marginBottom: 16 }}>That link doesn&rsquo;t go anywhere.</p>
      <Link href="/" className="btn btn-primary">Back to the builder</Link>
    </main>
  );
}
