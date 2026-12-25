import { defineConfig } from 'astro/config';
import { siteFrom } from './tools/release/site.mjs';

// SITE_URL is a repository variable in GitHub. Without it the site has no address of its own:
// no canonical links, no share image, no robots.txt and no sitemap. See docs/delivery.md.
export default defineConfig({
  site: siteFrom(process.env.SITE_URL),
  devToolbar: { enabled: false },
  // Named like every other file, so that tools/release/artifact.mjs knows it
  vite: { worker: { format: 'es', rollupOptions: { output: { entryFileNames: '_astro/[name].[hash].js', chunkFileNames: '_astro/[name].[hash].js' } } } },
});
