import type { Metadata } from 'next';
import PrivateAppGuard from '@/components/PrivateAppGuard';

export const metadata: Metadata = {
  title: 'Storyboard y Escaleta · MANGOAMARGO',
  robots: { index: false, follow: false },
};

export default function StoryboardRootGuardPage() {
  return (
    <PrivateAppGuard
      appName="Storyboard y Escaleta"
      description="Los storyboards y planes de rodaje son de carácter confidencial y solo abren desde el enlace asignado a cada proyecto."
    />
  );
}
