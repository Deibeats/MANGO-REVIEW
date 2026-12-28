import type { Metadata } from 'next';
import RedAmbientalCatalog from '@/components/RedAmbientalCatalog';

export const metadata: Metadata = {
  title: 'Catálogo de Unidades y Acción — Red Ambiental',
  description: 'Catálogo visual interactivo 2025–2026 por unidad de negocio de Red Ambiental.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function RedAmbientalCatalogPage() {
  return <RedAmbientalCatalog />;
}
