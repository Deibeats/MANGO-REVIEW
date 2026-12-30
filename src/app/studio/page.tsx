import type { Metadata } from 'next';
import { isStudioAuthenticated } from '@/lib/auth';
import StudioDashboard from '@/components/StudioDashboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Mango Review · Studio',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function StudioPage() {
  const authenticated = await isStudioAuthenticated();
  return <StudioDashboard initialAuthenticated={authenticated} />;
}
