import { NextResponse } from 'next/server';
import { destroySession } from '@/lib/auth';
import { sameOrigin } from '@/lib/api';
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response('Forbidden', { status: 403 });
  await destroySession();
  return new NextResponse(null, { status: 303, headers: { Location: '/' } });
}
