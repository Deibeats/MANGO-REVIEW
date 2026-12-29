import type { Metadata } from 'next';
import CalidraCatalog from '@/components/CalidraCatalog';

export const metadata: Metadata = {
  title: 'Catálogo de Locaciones — Calidra',
  description: 'Catálogo visual interactivo de locaciones de Calidra.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function CalidraCatalogPage() {
  return <CalidraCatalog />;
}
