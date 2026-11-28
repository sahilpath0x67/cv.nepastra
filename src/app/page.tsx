import ClientBuilder from '@/components/ClientBuilder';

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'NepAstra CV',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  publisher: { '@type': 'Organization', name: 'NepAstra Technology Pvt. Ltd.' },
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <h1 className="sr-only">NepAstra CV: free resume and CV builder</h1>
      <ClientBuilder />
    </>
  );
}
