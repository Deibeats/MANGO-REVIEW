import type { Metadata } from 'next';
import { Poppins } from 'next/font/google';
import GlobalPrivacyGate from '@/components/GlobalPrivacyGate';
import GlobalFullscreenControl from '@/components/GlobalFullscreenControl';
import './globals.css';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://app.mangoamargo.mx'),
  title: 'Mango Review — Revisión de Video, Imagen y PDF',
  description:
    'Mango Review · Plataforma privada de revisión y producción audiovisual de MANGOAMARGO.',
  icons: {
    icon: '/favicon.png?v=2',
    apple: '/apple-touch-icon.png?v=2',
  },
  openGraph: {
    type: 'website',
    siteName: 'MANGOAMARGO',
    title: 'Mango Review — MANGOAMARGO',
    description:
      'Plataforma privada de revisión y producción audiovisual de MANGOAMARGO.',
    images: [
      {
        url: '/brand/og-mango-preview.png?v=2',
        width: 1200,
        height: 630,
        alt: 'MANGOAMARGO · Plataforma Privada',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/brand/og-mango-preview.png?v=2'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${poppins.variable} dark`}>
      <body className={`${poppins.className} min-h-screen bg-[#111428] text-white font-sans antialiased selection:bg-[#FF6F57]/30 selection:text-[#FFC557]`}>
        <GlobalPrivacyGate />
        <GlobalFullscreenControl />
        {children}
      </body>
    </html>
  );
}
