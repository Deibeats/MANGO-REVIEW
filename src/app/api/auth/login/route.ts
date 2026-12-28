import { NextResponse } from 'next/server';
import {
  clearStudioSessionCookie,
  getStudioPassword,
  isStudioAuthenticated,
  setStudioSessionCookie,
} from '@/lib/auth';

export async function GET() {
  const authenticated = await isStudioAuthenticated();
  return NextResponse.json({ authenticated });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { password?: string };
  if (!body.password || body.password !== getStudioPassword()) {
    return NextResponse.json({ error: 'Contraseña incorrecta' }, { status: 401 });
  }
  await setStudioSessionCookie();
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  await clearStudioSessionCookie();
  return NextResponse.json({ ok: true });
}
