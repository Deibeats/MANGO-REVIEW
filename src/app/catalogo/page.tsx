import type { Metadata } from 'next';
import PrivateAppGuard from '@/components/PrivateAppGuard';

export const metadata: Metadata = {
  title: 'Catálogo de Locaciones · MANGOAMARGO',
  robots: { index: false, follow: false },
};

export default function CatalogoRootGuardPage() {
  return (
    <PrivateAppGuard
      appName="Catálogo de Locaciones"
      description="Cada catálogo visual es privado por cliente y únicamente puede consultarse con su enlace dedicado."
    />
  );
}
