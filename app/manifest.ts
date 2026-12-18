import type { MetadataRoute } from 'next';
import { SITE_DEFAULT_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from '@/lib/site';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} — ${SITE_TAGLINE}`,
    short_name: 'ATTIZ®',
    description: SITE_DEFAULT_DESCRIPTION,
    start_url: '/',
    display: 'standalone',
    background_color: '#FAF8F5',
    theme_color: '#111111',
    icons: [
      {
        src: '/logo.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/ATTIZ.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
