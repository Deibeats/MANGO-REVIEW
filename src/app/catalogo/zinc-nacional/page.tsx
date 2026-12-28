import type { Metadata } from 'next';
import ZincLocationCatalog from '@/components/ZincLocationCatalog';

export const metadata: Metadata = {
  title: 'Catálogo de Locaciones — Zinc Nacional',
  description: 'Catálogo visual interactivo de locaciones de Zinc Nacional.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ZincNacionalCatalogPage() {
  return <ZincLocationCatalog />;
}
