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
  title: 'Mango Review — Revisión de Video, Imagen y PDF',
  description:
    'Mango Review · Plataforma de revisión y aprobación audiovisual de MANGOAMARGO. Comentarios con timecode, anotaciones sobre cuadro, versiones y Mango AI.',
  icons: {
    icon: '/favicon.png',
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
