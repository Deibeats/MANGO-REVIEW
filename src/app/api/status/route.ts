import { NextResponse } from 'next/server';
import { isGoogleDriveConfigured } from '@/lib/storage';

export async function GET() {
  return NextResponse.json({
    media_driver: process.env.MEDIA_STORAGE_DRIVER || 'local',
    attachments_driver:
      process.env.ATTACHMENTS_STORAGE_DRIVER === 'gdrive' && isGoogleDriveConfigured()
        ? 'gdrive'
        : 'local',
    gdrive_configured: isGoogleDriveConfigured(),
  });
}
