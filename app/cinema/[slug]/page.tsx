import { cache } from 'react';
import type { Metadata } from 'next';
import CinemaClient, { type WeddingMeta } from './CinemaClient';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
}

interface MetaApiResponse {
  status: string;
  data?: WeddingMeta;
}

const getWeddingMeta = cache(async (slug: string): Promise<MetaApiResponse | null> => {
  try {
    const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
    const res = await fetch(`${apiUrl}/api/weddings/${encodeURIComponent(slug)}/meta`, {
      cache: 'no-store',
    });

    if (!res.ok) return null;
    return (await res.json()) as MetaApiResponse;
  } catch (error) {
    console.error('Failed to fetch cinema metadata on server:', error);
    return null;
  }
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const metaResponse = await getWeddingMeta(slug);
  const data = metaResponse?.data ?? null;

  const title = data?.title
    ? `${data.title} — Le Film | KURGINIAN.PRO`
    : 'KURGINIAN.PRO — Cinema';
  const description = data?.subtitle || 'Film de mariage 4K — KURGINIAN.PRO';

  const cover =
    data?.cinema_v2?.hero_poster_url ||
    data?.cinema_v2?.main_film?.poster_url ||
    data?.covers_data?.[0]?.url ||
    data?.covers?.[0] ||
    '/apple-touch-icon.png';

  return {
    title,
    description,
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
        noimageindex: true,
      },
    },
    openGraph: {
      title,
      description,
      type: 'website',
      images: [cover],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [cover],
    },
  };
}

export default async function CinemaPage({ params }: PageProps) {
  const { slug } = await params;
  const metaResponse = await getWeddingMeta(slug);

  return (
    <CinemaClient
      slug={slug}
      initialMeta={metaResponse?.data ?? null}
    />
  );
}
