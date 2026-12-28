import { isStudioAuthenticated } from '@/lib/auth';
import StudioDashboard from '@/components/StudioDashboard';

export const dynamic = 'force-dynamic';

export default async function StudioPage() {
  const authenticated = await isStudioAuthenticated();
  return <StudioDashboard initialAuthenticated={authenticated} />;
}
