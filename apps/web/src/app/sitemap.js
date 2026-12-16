import { homeUrl, publicPages, listedInSearch } from '../features/public-clients/metadata.js';

export const dynamic = 'force-dynamic';

export default function sitemap() {
  return Object.keys(publicPages).filter(listedInSearch).map(path => ({ url: new URL(path, homeUrl).href }));
}
