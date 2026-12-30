import type { Metadata } from 'next';
import PrivateAppGuard from '@/components/PrivateAppGuard';

export const metadata: Metadata = {
  title: 'Mango Review · MANGOAMARGO',
  robots: { index: false, follow: false },
};

export default function ReviewRootGuardPage() {
  return (
    <PrivateAppGuard
      appName="Mango Review"
      description="Esta aplicación solo puede abrirse mediante el enlace privado de un proyecto o entrega asignada."
    />
  );
}
