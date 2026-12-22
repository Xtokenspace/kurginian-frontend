import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import CinemaPage, {
  generateMetadata as generateCinemaMetadata,
} from '@/app/cinema/[slug]/page';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
}

const RESERVED_ROOT_SLUGS = new Set(['api', 'cinema', 'weddings', 'studio']);
const STATIC_ASSET_EXT_RE = /\.(?:png|jpg|jpeg|webp|svg|ico|css|js|txt|xml|json|map|woff2?)$/i;

async function isCinemaHostRequest(): Promise<boolean> {
  const h = await headers();
  const rawHost = h.get('x-forwarded-host') || h.get('host') || '';
  const host = rawHost.split(',')[0].trim().split(':')[0].toLowerCase();
  return host === 'cinema.kurginian.pro' || host === 'cinema.localhost';
}

function isBlockedRootSlug(slug: string): boolean {
  const lower = slug.toLowerCase();
  return RESERVED_ROOT_SLUGS.has(lower) || STATIC_ASSET_EXT_RE.test(lower);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const isCinemaHost = await isCinemaHostRequest();
  if (!isCinemaHost) {
    return {
      title: 'Not Found',
      robots: { index: false, follow: false },
    };
  }

  const { slug } = await params;
  if (isBlockedRootSlug(slug)) {
    return {
      title: 'Not Found',
      robots: { index: false, follow: false },
    };
  }

  return generateCinemaMetadata({ params });
}

export default async function RootSlugPage({ params }: PageProps) {
  const isCinemaHost = await isCinemaHostRequest();
  if (!isCinemaHost) {
    notFound();
  }

  const { slug } = await params;
  if (isBlockedRootSlug(slug)) {
    notFound();
  }

  return <CinemaPage params={params} />;
}
