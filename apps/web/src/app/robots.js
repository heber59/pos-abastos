import { homeUrl } from '../features/public-clients/metadata.js';

export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: new URL('sitemap.xml', homeUrl).href,
  };
}
