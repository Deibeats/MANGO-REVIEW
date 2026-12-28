import { NextResponse } from 'next/server';
import { getDatabaseDriver } from '@/lib/db';
import { isGoogleDriveConfigured, isR2Active, isR2Configured } from '@/lib/storage';

export async function GET() {
  const r2Active = isR2Active();
  const gdriveActive =
    (process.env.ATTACHMENTS_STORAGE_DRIVER || '').toLowerCase() === 'gdrive' &&
    isGoogleDriveConfigured();

  return NextResponse.json({
    db_driver: getDatabaseDriver(),
    media_driver: r2Active ? 'r2' : 'local',
    attachments_driver: gdriveActive ? 'gdrive' : r2Active ? 'r2' : 'local',
    r2_configured: isR2Configured(),
    gdrive_configured: isGoogleDriveConfigured(),
  });
}
