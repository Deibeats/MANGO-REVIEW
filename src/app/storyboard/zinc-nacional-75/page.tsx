import type { Metadata } from 'next';
import Zinc75StoryboardClient from '@/components/Zinc75StoryboardClient';

export const metadata: Metadata = {
  title: 'Escaleta y Storyboard Visual — 75 Años Zinc Nacional',
  description:
    'Escaleta técnica, storyboard visual interactivo y plan de rodaje para el video institucional de 75 Años de Zinc Nacional (Propuesta B v1.2).',
  openGraph: {
    title: 'Escaleta y Storyboard Visual — 75 Años Zinc Nacional',
    description:
      'Escaleta técnica, storyboard visual interactivo y plan de rodaje · MANGOAMARGO.',
    images: [
      {
        url: '/brand/og-mango-preview.png?v=2',
        width: 1200,
        height: 630,
        alt: 'MANGOAMARGO · 75 Años Zinc Nacional',
      },
    ],
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function ZincNacional75StoryboardPage() {
  return <Zinc75StoryboardClient />;
}
