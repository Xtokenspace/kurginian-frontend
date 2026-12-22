import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import HomeClient from './HomeClient';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const h = await headers();
  const rawHost = h.get('x-forwarded-host') || h.get('host') || '';
  const host = rawHost.split(',')[0].trim().split(':')[0].toLowerCase();

  if (host === 'cinema.kurginian.pro' || host === 'cinema.localhost') {
    redirect('https://kurginian.pro');
  }

  return <HomeClient />;
}
